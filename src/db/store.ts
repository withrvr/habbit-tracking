import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import { SCHEMA_VERSION } from "../domain/backup";
import type { Entry, Habit, Note, Page, Section, Settings } from "../domain/types";

/** Everything the app keeps (ADR-002). Loaded into memory at start. */
export interface Snapshot {
  pages: Page[];
  sections: Section[];
  habits: Habit[];
  entries: Entry[];
  notes: Note[];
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
}

type RecordStore = "pages" | "sections" | "habits" | "entries" | "notes";

export type Op =
  | { type: "put"; store: "pages"; value: Page }
  | { type: "put"; store: "sections"; value: Section }
  | { type: "put"; store: "habits"; value: Habit }
  | { type: "put"; store: "entries"; value: Entry }
  | { type: "put"; store: "notes"; value: Note }
  | { type: "delete"; store: Exclude<RecordStore, "entries">; key: string }
  | { type: "delete"; store: "entries"; key: [string, string] }
  | { type: "settings"; value: Settings }
  | { type: "meta"; value: Meta };

/** All writes of one user action go through `apply`, in one transaction. */
export interface Store {
  load(): Promise<Snapshot>;
  apply(ops: Op[]): Promise<void>;
  close(): void;
}

interface HabitDB extends DBSchema {
  pages: { key: string; value: Page };
  sections: { key: string; value: Section; indexes: { pageId: string } };
  habits: { key: string; value: Habit; indexes: { pageId: string; sectionId: string } };
  entries: { key: [string, string]; value: Entry; indexes: { date: string; habitId: string } };
  notes: { key: string; value: Note; indexes: { scopeKey: [string, string] } };
  kv: { key: string; value: unknown };
}

const STORES = ["pages", "sections", "habits", "entries", "notes", "kv"] as const;

export const DB_NAME = "habit-tracker";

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
    },
    blocking() {
      // A newer version of the app wants to upgrade the database: let it.
      db.close();
    },
  });

  return {
    async load() {
      const tx = db.transaction(STORES, "readonly");
      const [pages, sections, habits, entries, notes, settings, meta] = await Promise.all([
        tx.objectStore("pages").getAll(),
        tx.objectStore("sections").getAll(),
        tx.objectStore("habits").getAll(),
        tx.objectStore("entries").getAll(),
        tx.objectStore("notes").getAll(),
        tx.objectStore("kv").get("settings") as Promise<Settings | undefined>,
        tx.objectStore("kv").get("meta") as Promise<Meta | undefined>,
      ]);
      await tx.done;
      return { pages, sections, habits, entries, notes, settings, meta: meta ?? {} };
    },

    async apply(ops) {
      if (ops.length === 0) return;
      const tx = db.transaction(STORES, "readwrite");
      const writes: Promise<unknown>[] = [];
      for (const op of ops) {
        if (op.type === "settings") writes.push(tx.objectStore("kv").put(op.value, "settings"));
        else if (op.type === "meta") writes.push(tx.objectStore("kv").put(op.value, "meta"));
        else if (op.type === "put") {
          // The union keeps value and store in step; the cast only satisfies the generic.
          writes.push(tx.objectStore(op.store as "pages").put(op.value as Page));
        } else if (op.store === "entries") writes.push(tx.objectStore("entries").delete(op.key));
        else writes.push(tx.objectStore(op.store).delete(op.key));
      }
      await Promise.all([...writes, tx.done]);
    },

    close() {
      db.close();
    },
  };
}
