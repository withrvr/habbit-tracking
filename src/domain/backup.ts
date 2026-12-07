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
