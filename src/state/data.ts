import { downloadBackup } from "../app/backup";
import type { AppData, FileContent } from "../domain/backup";
import { importedSettings, mergeData } from "../domain/import";
import { DEFAULT_SETTINGS, type Settings } from "../domain/types";
import { allData, commitWithUndo, meta, ownSettings, puts, selectedPageId, settings } from "./app";

/** Changes to everything at once: import, reset and erase. All of them can be undone. */

export type FullContent = Extract<FileContent, { kind: "full" }>;

export const isEmpty = (data: AppData) =>
  data.pages.length + data.notes.length + data.todos.length === 0;

/** Everything here is replaced by the file. What was here is saved as a file first. */
export async function replaceAll(content: FullContent): Promise<boolean> {
  if (!isEmpty(allData())) await downloadBackup();
  const ok = await commitWithUndo(
    [{ type: "clear" }, ...puts({ ...content, settings: ownSettings(content.settings) })],
    "Replaced with the file. The data from before was saved as a file.",
  );
  if (ok) selectedPageId.value = null;
  return ok;
}

export const mergeWith = (content: FullContent) =>
  mergeData({ ...allData(), settings: settings.value }, content);

export function merge(content: FullContent): Promise<boolean> {
  const { changes, added, updated } = mergeWith(content);
  return commitWithUndo(puts(changes), `Merged: ${added} added, ${updated} updated.`);
}

export const importSettings = (file: Partial<Settings>) =>
  commitWithUndo(
    [{ type: "settings", patch: importedSettings(settings.value, file) }],
    "Settings imported.",
  );

/** Back to how the app came. What the user made themself stays: parts, templates and comparisons. */
export const resetSettings = () => {
  const { dayParts: _, templates: __, compares: ___, ...rest } = DEFAULT_SETTINGS;
  const patch = Object.fromEntries(Object.keys(rest).map((k) => [k, undefined]));
  return commitWithUndo([{ type: "settings", patch }], "Settings are back to their defaults.");
};

/**
 * Deletes everything, and forgets the backup folder: otherwise today's backup there would be
 * replaced by an empty one.
 */
export function eraseAll(): Promise<boolean> {
  // The database makes this one by itself, so memory may not know it.
  const known = { ...meta.value, backupInstallId: "" };
  const forget = Object.fromEntries(Object.keys(known).map((k) => [k, undefined]));
  selectedPageId.value = null;
  return commitWithUndo(
    [{ type: "clear" }, { type: "meta", patch: forget }],
    "Everything is erased.",
  );
}
