import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import { SCHEMA_VERSION } from "../domain/backup";
import { carryOldAccent } from "../domain/colors";
import type { Notice } from "../domain/schedule";
import type { Entry, Habit, Note, Page, Section, Settings, Todo } from "../domain/types";

/** Everything the app keeps (ADR-002). Loaded into memory at start. */
export interface Snapshot {
  pages: Page[];
  sections: Section[];
  habits: Habit[];
  entries: Entry[];
  notes: Note[];
  todos: Todo[];
  /** Only what was changed; the defaults fill in the rest. */
  settings: Partial<Settings>;
  meta: Meta;
}

export interface Meta {
  lastBackupAt?: string;
  persistAsked?: boolean;
  /** The folder chosen for automatic backups. Never part of a backup file. */
  backupFolder?: FileSystemDirectoryHandle;
  /** Random id in this install's automatic backup file names. */
  backupInstallId?: string;
  /** When "Not now" was tapped on the automatic backup suggestion. */
  backupNudgeDismissedAt?: string;
  /** When "Tomorrow" was tapped on the reminder to back up. */
  backupReminderAt?: string;
  /** A row was held or dragged once, so the "hold a habit" tip is no longer shown. */
  holdTipSeen?: boolean;
  /** Reminders to show again; `at` is the new time. */
  snoozed?: Notice[];
  /** Reminders that came while nobody could see them, for the card in Today. */
  missed?: Notice[];
  /** Pictures to share leave out the names of habits. */
  hideNames?: boolean;
  /** Open to-dos from before this day were left there on purpose. */
  todosFrom?: string;
}

type RecordStore = "pages" | "sections" | "habits" | "entries" | "notes" | "todos";

/**
 * A tick is counted on from the entry that was read before. Another tab or a notification may
 * have written a newer one since; `join` then says what the two make together.
 */
export interface Over {
  seen: Entry | undefined;
  join: (theirs: Entry) => Entry;
}

export type Op =
  | { type: "put"; store: "pages"; value: Page }
  | { type: "put"; store: "sections"; value: Section }
  | { type: "put"; store: "habits"; value: Habit }
  | { type: "put"; store: "entries"; value: Entry; over?: Over }
  | { type: "put"; store: "notes"; value: Note }
  | { type: "put"; store: "todos"; value: Todo }
  | { type: "delete"; store: Exclude<RecordStore, "entries">; key: string }
  | { type: "delete"; store: "entries"; key: [string, string] }
  /**
   * Only the fields in `patch` are written, each to its own record. So a tab with old memory
   * cannot undo another tab's change, and nothing has to be read before the commit.
   */
  | { type: "settings"; patch: Partial<Settings> }
  | { type: "meta"; patch: Partial<Meta> }
  /** Empties every store and the settings. What the app remembers about itself (meta) stays. */
  | { type: "clear" };

const same = (a: Entry, b: Entry | undefined) =>
  a.updatedAt === b?.updatedAt && a.count === b.count;

/** All writes of one user action go through `apply`, in one transaction. */
export interface Store {
  load(): Promise<Snapshot>;
  /** Returns the entries that became something else than `ops` asked for (see `Over`). */
  apply(ops: Op[]): Promise<Entry[]>;
  /** This install's id for backup file names; created once, the same in every tab. */
  installId(): Promise<string>;
  close(): void;
}

interface HabitDB extends DBSchema {
  pages: { key: string; value: Page };
  sections: { key: string; value: Section; indexes: { pageId: string } };
  habits: { key: string; value: Habit; indexes: { pageId: string; sectionId: string } };
  entries: { key: [string, string]; value: Entry; indexes: { date: string; habitId: string } };
  notes: { key: string; value: Note; indexes: { scopeKey: [string, string] } };
  todos: { key: string; value: Todo };
  kv: { key: string; value: unknown };
}

const STORES = ["pages", "sections", "habits", "entries", "notes", "todos", "kv"] as const;

export const DB_NAME = "habit-tracker";

type KvGroup = "settings" | "meta";

/** The fields of one group, which are kept as `settings.theme`, `meta.todosFrom` and so on. */
function group(name: KvGroup, keys: string[], values: unknown[]): object {
  const prefix = `${name}.`;
  return Object.fromEntries(
    keys.flatMap((k, i) => (k.startsWith(prefix) ? [[k.slice(prefix.length), values[i]]] : [])),
  );
}

/** `outdated` is called once a newer version of the app has taken over the database. */
export async function openStore(name = DB_NAME, outdated = () => {}): Promise<Store> {
  const db: IDBPDatabase<HabitDB> = await openDB<HabitDB>(name, SCHEMA_VERSION, {
    async upgrade(db, oldVersion, _newVersion, tx) {
      // Migrations run in order; each block upgrades from one version to the next.
      if (oldVersion < 1) {
        db.createObjectStore("pages", { keyPath: "id" });
        const sections = db.createObjectStore("sections", { keyPath: "id" });
        sections.createIndex("pageId", "pageId");
        const habits = db.createObjectStore("habits", { keyPath: "id" });
        habits.createIndex("pageId", "pageId");
        habits.createIndex("sectionId", "sectionId");
        const entries = db.createObjectStore("entries", { keyPath: ["habitId", "date"] });
        entries.createIndex("date", "date");
        entries.createIndex("habitId", "habitId");
        const notes = db.createObjectStore("notes", { keyPath: "id" });
        notes.createIndex("scopeKey", ["scope", "key"]);
        db.createObjectStore("kv");
      }
      if (oldVersion < 2) {
        db.createObjectStore("todos", { keyPath: "id" });
        // Settings and meta were one record each; now every field has its own.
        const kv = tx.objectStore("kv");
        for (const name of ["settings", "meta"] satisfies KvGroup[]) {
          const old = (await kv.get(name)) as object | undefined;
          for (const [k, v] of Object.entries(old ?? {})) await kv.put(v, `${name}.${k}`);
          await kv.delete(name);
        }
      }
      if (oldVersion < 3) {
        // Each theme has a colour of its own, and there is one look (ADR-012).
        const kv = tx.objectStore("kv");
        const accent = await kv.get("settings.accent");
        for (const [k, v] of Object.entries(carryOldAccent({ accent })))
          await kv.put(v, `settings.${k}`);
        for (const k of ["accent", "look"]) await kv.delete(`settings.${k}`);
      }
    },
    blocking() {
      // A newer version of the app wants to upgrade the database: let it, then become it.
      // Staying open would show changes that are no longer saved.
      db.close();
      outdated();
    },
  });

  /** `theirs` stood where `ours` is now: put both together. */
  async function join(ours: Entry, over: Over, theirs: Entry): Promise<Entry> {
    const tx = db.transaction("entries", "readwrite");
    const now = await tx.store.get([ours.habitId, ours.date]);
    // Someone else may have written over ours in the meantime, and counts on.
    const value = over.join(now && !same(now, ours) ? now : theirs);
    await tx.store.put(value);
    await tx.done;
    return value;
  }

  return {
    async load() {
      const tx = db.transaction(STORES, "readonly");
      const [pages, sections, habits, entries, notes, todos, keys, values] = await Promise.all([
        tx.objectStore("pages").getAll(),
        tx.objectStore("sections").getAll(),
        tx.objectStore("habits").getAll(),
        tx.objectStore("entries").getAll(),
        tx.objectStore("notes").getAll(),
        tx.objectStore("todos").getAll(),
        tx.objectStore("kv").getAllKeys(),
        tx.objectStore("kv").getAll(),
      ]);
      await tx.done;
      return {
        pages,
        sections,
        habits,
        entries,
        notes,
        todos,
        settings: group("settings", keys, values) as Partial<Settings>,
        meta: group("meta", keys, values) as Meta,
      };
    },

    async apply(ops) {
      if (ops.length === 0) return [];
      const tx = db.transaction(STORES, "readwrite");
      const writes: Promise<unknown>[] = [];
      const counted: { value: Entry; over: Over; there: Promise<Entry | undefined> }[] = [];
      const write = (op: Op) => {
        if (op.type === "clear") {
          for (const name of STORES) if (name !== "kv") writes.push(tx.objectStore(name).clear());
          // "/" is the character after ".".
          writes.push(tx.objectStore("kv").delete(IDBKeyRange.bound("settings.", "settings/")));
        } else if (op.type === "settings" || op.type === "meta") {
          const kv = tx.objectStore("kv");
          for (const [k, v] of Object.entries(op.patch)) {
            const key = `${op.type}.${k}`;
            writes.push(v === undefined ? kv.delete(key) : kv.put(v, key));
          }
        } else if (op.type === "put") {
          if (op.store === "entries" && op.over) {
            const { value, over } = op;
            const there = tx.objectStore("entries").get([value.habitId, value.date]);
            counted.push({ value, over, there });
            writes.push(there);
          }
          // The union keeps value and store in step; the cast only satisfies the generic.
          writes.push(tx.objectStore(op.store as "pages").put(op.value as Page));
        } else if (op.store === "entries") writes.push(tx.objectStore("entries").delete(op.key));
        else writes.push(tx.objectStore(op.store).delete(op.key));
      };
      try {
        ops.forEach(write);
      } catch (err) {
        // A value the database refuses throws at once. Nothing of the action may stay behind.
        tx.abort();
        await Promise.allSettled([...writes, tx.done]);
        throw err;
      }
      // Asking for the commit now saves the action even if the app is closed this instant. So
      // nothing is waited for before it, and what turns out to have been there is joined after.
      tx.commit();
      await Promise.all([...writes, tx.done]);
      const joined: Entry[] = [];
      for (const { value, over, there } of counted) {
        const theirs = await there;
        if (theirs && !same(theirs, over.seen)) joined.push(await join(value, over, theirs));
      }
      return joined;
    },

    async installId() {
      const tx = db.transaction("kv", "readwrite");
      const key = "meta.backupInstallId";
      const old = (await tx.store.get(key)) as string | undefined;
      const id = old ?? crypto.randomUUID().slice(0, 8);
      if (!old) await tx.store.put(id, key);
      await tx.done;
      return id;
    },

    close() {
      db.close();
    },
  };
}
