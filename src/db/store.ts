import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import { SCHEMA_VERSION } from "../domain/backup";
import type { Entry, Habit, Note, Page, Section, Settings, Todo } from "../domain/types";

/** Everything the app keeps (ADR-002). Loaded into memory at start. */
export interface Snapshot {
  pages: Page[];
  sections: Section[];
  habits: Habit[];
  entries: Entry[];
  notes: Note[];
  todos: Todo[];
  settings: Settings | undefined;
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
  /** A row was held or dragged once, so the "hold a habit" tip is no longer shown. */
  holdTipSeen?: boolean;
  /** Open to-dos from before this day were left there on purpose. */
  todosFrom?: string;
}

type RecordStore = "pages" | "sections" | "habits" | "entries" | "notes" | "todos";

export type Op =
  | { type: "put"; store: "pages"; value: Page }
  | { type: "put"; store: "sections"; value: Section }
  | { type: "put"; store: "habits"; value: Habit }
  | { type: "put"; store: "entries"; value: Entry }
  | { type: "put"; store: "notes"; value: Note }
  | { type: "put"; store: "todos"; value: Todo }
  | { type: "delete"; store: Exclude<RecordStore, "entries">; key: string }
  | { type: "delete"; store: "entries"; key: [string, string] }
  /** Merged into the stored record, so a tab with old memory cannot undo another tab's change. */
  | { type: "settings"; patch: Partial<Settings> }
  | { type: "meta"; patch: Partial<Meta> };

/** All writes of one user action go through `apply`, in one transaction. */
export interface Store {
  load(): Promise<Snapshot>;
  apply(ops: Op[]): Promise<void>;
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

/** `old` with `patch` applied; a key set to undefined is removed. */
function merged(old: unknown, patch: object): object {
  const next = { ...(old as object | undefined), ...patch };
  return Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined));
}

export async function openStore(name = DB_NAME): Promise<Store> {
  const db: IDBPDatabase<HabitDB> = await openDB<HabitDB>(name, SCHEMA_VERSION, {
    upgrade(db, oldVersion) {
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
      if (oldVersion < 2) db.createObjectStore("todos", { keyPath: "id" });
    },
    blocking() {
      // A newer version of the app wants to upgrade the database: let it, then become it.
      // Staying open would show changes that are no longer saved.
      db.close();
      globalThis.location?.reload();
    },
  });

  return {
    async load() {
      const tx = db.transaction(STORES, "readonly");
      const [pages, sections, habits, entries, notes, todos, settings, meta] = await Promise.all([
        tx.objectStore("pages").getAll(),
        tx.objectStore("sections").getAll(),
        tx.objectStore("habits").getAll(),
        tx.objectStore("entries").getAll(),
        tx.objectStore("notes").getAll(),
        tx.objectStore("todos").getAll(),
        tx.objectStore("kv").get("settings") as Promise<Settings | undefined>,
        tx.objectStore("kv").get("meta") as Promise<Meta | undefined>,
      ]);
      await tx.done;
      return { pages, sections, habits, entries, notes, todos, settings, meta: meta ?? {} };
    },

    async apply(ops) {
      if (ops.length === 0) return;
      const tx = db.transaction(STORES, "readwrite");
      const writes: Promise<unknown>[] = [];
      let reads = false;
      for (const op of ops) {
        if (op.type === "settings" || op.type === "meta") {
          reads = true;
          const kv = tx.objectStore("kv");
          const { type, patch } = op;
          writes.push(kv.get(type).then((old) => kv.put(merged(old, patch), type)));
        } else if (op.type === "put") {
          // The union keeps value and store in step; the cast only satisfies the generic.
          writes.push(tx.objectStore(op.store as "pages").put(op.value as Page));
        } else if (op.store === "entries") writes.push(tx.objectStore("entries").delete(op.key));
        else writes.push(tx.objectStore(op.store).delete(op.key));
      }
      // Asking for the commit now saves the action even if the app is closed this instant.
      if (!reads) tx.commit();
      await Promise.all([...writes, tx.done]);
    },

    async installId() {
      const tx = db.transaction("kv", "readwrite");
      const meta = ((await tx.store.get("meta")) as Meta | undefined) ?? {};
      const id = meta.backupInstallId ?? crypto.randomUUID().slice(0, 8);
      if (!meta.backupInstallId) await tx.store.put({ ...meta, backupInstallId: id }, "meta");
      await tx.done;
      return id;
    },

    close() {
      db.close();
    },
  };
}
