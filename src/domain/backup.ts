import type { Entry, Habit, ISODate, Note, Page, Section, Settings, Template, Todo } from "./types";

export const APP_ID = "habit-tracker";
export const SCHEMA_VERSION = 3;

/** Everything the user has entered. */
export interface AppData {
  pages: Page[];
  sections: Section[];
  habits: Habit[];
  entries: Entry[];
  notes: Note[];
  todos: Todo[];
}

/** What a file holds: everything, only the settings, or one page to start from. */
export type FileContent =
  | ({ kind: "full"; settings: Partial<Settings> } & AppData)
  | { kind: "settings"; settings: Partial<Settings> }
  | { kind: "template"; template: Template };

export type AppFile = {
  app: typeof APP_ID;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
} & FileContent;

export const buildFile = (content: FileContent, appVersion: string, now: Date): AppFile => ({
  app: APP_ID,
  schemaVersion: SCHEMA_VERSION,
  appVersion,
  exportedAt: now.toISOString(),
  ...content,
});

export const settingsFileName = (today: ISODate) => `habits-settings-${today}.json`;

/** "habits-template-gym.json"; letters of any script stay. */
export const templateFileName = (name: string) => {
  const words = name.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? ["page"];
  return `habits-template-${words.join("-")}.json`;
};

export const backupFileName = (today: ISODate) => `habits-backup-${today}.json`;

/**
 * One automatic backup per day and per install. The install id keeps two browsers that
 * share a folder, or a fresh install after the browser's data was cleared, from
 * overwriting each other's files. The prefix keeps pruning away from files saved by hand.
 */
export const AUTO_BACKUP_KEEP = 30;
export const autoBackupFileName = (today: ISODate, installId: string) =>
  `habits-auto-backup-${today}-${installId}.json`;
const AUTO_NAME = /^habits-auto-backup-\d{4}-\d{2}-\d{2}-([0-9a-f]+)\.json$/;

/** This install's backups to delete so that only its newest `keep` days remain. */
export function autoBackupsToPrune(
  names: string[],
  installId: string,
  keep = AUTO_BACKUP_KEEP,
): string[] {
  const dated = names.filter((n) => AUTO_NAME.exec(n)?.[1] === installId).sort();
  return dated.slice(0, Math.max(0, dated.length - keep));
}
