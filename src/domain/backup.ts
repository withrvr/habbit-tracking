import type { Entry, Habit, ISODate, Note, Page, Section, Settings } from "./types";

export const APP_ID = "habit-tracker";
export const SCHEMA_VERSION = 1;

export interface Backup {
  app: typeof APP_ID;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  kind: "full";
  settings: Settings;
  pages: Page[];
  sections: Section[];
  habits: Habit[];
  entries: Entry[];
  notes: Note[];
}

export function buildBackup(
  data: Omit<Backup, "app" | "schemaVersion" | "exportedAt" | "kind" | "appVersion">,
  appVersion: string,
  now: Date,
): Backup {
  return {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    appVersion,
    exportedAt: now.toISOString(),
    kind: "full",
    ...data,
  };
}

export const backupFileName = (today: ISODate) => `habits-backup-${today}.json`;

/** Automatic backups use their own prefix, so pruning never touches files saved by hand. */
export const AUTO_BACKUP_KEEP = 30;
export const autoBackupFileName = (today: ISODate) => `habits-auto-backup-${today}.json`;
const AUTO_NAME = /^habits-auto-backup-(\d{4}-\d{2}-\d{2})\.json$/;

/** The automatic backups to delete so that only the newest `keep` days remain. */
export function autoBackupsToPrune(names: string[], keep = AUTO_BACKUP_KEEP): string[] {
  const dated = names.filter((n) => AUTO_NAME.test(n)).sort();
  return dated.slice(0, Math.max(0, dated.length - keep));
}
