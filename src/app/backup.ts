import { effect, signal } from "@preact/signals";
import {
  autoBackupFileName,
  autoBackupsToPrune,
  backupFileName,
  buildBackup,
} from "../domain/backup";
import {
  entries,
  habits,
  meta,
  pages,
  ready,
  sections,
  settings,
  today,
  updateMeta,
} from "../state/app";
import { showToast } from "../ui/toast";

/** Everything in one JSON text: the same format for manual and automatic backups. */
function backupJson(): string {
  const backup = buildBackup(
    {
      settings: settings.value,
      pages: pages.value,
      sections: sections.value,
      habits: habits.value,
      entries: [...entries.value.values()],
      notes: [],
    },
    __APP_VERSION__,
    new Date(),
  );
  return JSON.stringify(backup, null, 2);
}

/** Data only, without the export time: used to skip writes when nothing changed. */
function dataFingerprint(): string {
  return JSON.stringify([
    settings.value,
    pages.value,
    sections.value,
    habits.value,
    [...entries.value.values()],
  ]);
}

// ---- manual backup ---------------------------------------------------------------------

function backupFile(): File {
  return new File([backupJson()], backupFileName(today.value), { type: "application/json" });
}

export const canShareFiles = () =>
  typeof navigator.canShare === "function" &&
  navigator.canShare({ files: [new File(["{}"], "x.json", { type: "application/json" })] });

export async function downloadBackup(): Promise<void> {
  const file = backupFile();
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  await updateMeta({ lastBackupAt: new Date().toISOString() });
  showToast({ text: `Saved ${file.name}. Keep it somewhere safe (Drive, OneDrive).` });
}

export async function shareBackup(): Promise<void> {
  const file = backupFile();
  try {
    await navigator.share({ files: [file], title: "Habit Tracker backup" });
    await updateMeta({ lastBackupAt: new Date().toISOString() });
  } catch (err) {
    if ((err as Error).name !== "AbortError") {
      showToast({
        kind: "error",
        text: "Sharing did not work here. Use “Download backup” instead.",
      });
    }
  }
}

// ---- automatic backup to a folder (ADR-011) ------------------------------------------------

export type AutoBackupStatus =
  | { state: "unsupported" }
  | { state: "off" }
  | { state: "on"; folder: string; lastAt: string | null }
  | { state: "paused"; folder: string }
  | { state: "failed"; folder: string; message: string };

export const autoBackupSupported = () =>
  typeof window !== "undefined" && typeof window.showDirectoryPicker === "function";

export const autoBackup = signal<AutoBackupStatus>({ state: "off" });

const LAST_KEY = "habit-tracker:last-auto-backup";
const DELAY_MS = 1500;
let timer: ReturnType<typeof setTimeout> | undefined;
let written: string | null = null;
let running: Promise<void> | null = null;

async function permission(folder: FileSystemDirectoryHandle, ask: boolean) {
  const desc = { mode: "readwrite" } as const;
  if (ask && folder.requestPermission) return folder.requestPermission(desc);
  return folder.queryPermission ? folder.queryPermission(desc) : "granted";
}

async function installId(): Promise<string> {
  const known = meta.value.backupInstallId;
  if (known) return known;
  const id = crypto.randomUUID().slice(0, 8);
  await updateMeta({ backupInstallId: id });
  return id;
}

/** Housekeeping only: the backup is already saved, so a failure here is not a failed backup. */
async function prune(folder: FileSystemDirectoryHandle, id: string): Promise<void> {
  try {
    const names: string[] = [];
    for await (const name of (folder as unknown as { keys(): AsyncIterable<string> }).keys()) {
      names.push(name);
    }
    for (const old of autoBackupsToPrune(names, id)) await folder.removeEntry(old);
  } catch (err) {
    console.warn("Old automatic backups were not removed", err);
  }
}

/** Writes today's file and prunes old ones. Only data changes cause a write. */
async function writeNow(): Promise<void> {
  const folder = meta.value.backupFolder;
  if (!folder || !ready.value) return;
  try {
    if ((await permission(folder, false)) !== "granted") {
      autoBackup.value = { state: "paused", folder: folder.name };
      return;
    }
    const fingerprint = dataFingerprint();
    if (fingerprint !== written) {
      const id = await installId();
      const file = await folder.getFileHandle(autoBackupFileName(today.value, id), {
        create: true,
      });
      const out = await file.createWritable();
      await out.write(backupJson());
      await out.close();
      written = fingerprint;
      localStorage.setItem(LAST_KEY, new Date().toISOString());
      await prune(folder, id);
    }
    autoBackup.value = { state: "on", folder: folder.name, lastAt: localStorage.getItem(LAST_KEY) };
  } catch (err) {
    console.error(err);
    const name = (err as Error).name;
    autoBackup.value = {
      state: "failed",
      folder: folder.name,
      message:
        name === "NotFoundError"
          ? "The backup folder was moved or deleted. Choose a folder again."
          : name === "NotAllowedError" || name === "SecurityError"
            ? "The browser no longer lets the app write to that folder. Choose it again."
            : "The last backup could not be written. The app will try again on the next change.",
    };
  }
}

function run(): Promise<void> {
  // One write at a time; a change during a write is picked up by the next one.
  running = (running ?? Promise.resolve()).then(() => writeNow());
  return running;
}

function schedule(): void {
  clearTimeout(timer);
  timer = setTimeout(() => void run(), DELAY_MS);
}

/** Starts watching the data. Each change writes a backup shortly after. */
export function setupAutoBackup(): void {
  if (!autoBackupSupported()) {
    autoBackup.value = { state: "unsupported" };
    return;
  }
  effect(() => {
    // Read every signal a backup contains, so any change schedules a write.
    void [settings.value, pages.value, sections.value, habits.value, entries.value, today.value];
    const folder = meta.value.backupFolder;
    if (!ready.value) return;
    if (!folder) {
      autoBackup.value = { state: "off" };
      return;
    }
    // peek(): the status is written by writeNow, so reading it here must not re-run this.
    if (autoBackup.peek().state === "off") {
      autoBackup.value = {
        state: "on",
        folder: folder.name,
        lastAt: localStorage.getItem(LAST_KEY),
      };
    }
    schedule();
  });
  // Leaving the app (switching apps, closing the tab) writes at once.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && timer !== undefined) {
      clearTimeout(timer);
      void run();
    }
  });
}

/** Asks for a folder (needs a tap) and writes the first backup into it. */
export async function chooseBackupFolder(): Promise<void> {
  if (!window.showDirectoryPicker) return;
  let folder: FileSystemDirectoryHandle;
  try {
    folder = await window.showDirectoryPicker({
      id: "habit-backups",
      mode: "readwrite",
      startIn: "documents",
    });
  } catch (err) {
    if ((err as Error).name !== "AbortError") {
      showToast({ kind: "error", text: "That folder cannot be used. Try another one." });
    }
    return;
  }
  written = null;
  await updateMeta({ backupFolder: folder, backupNudgeDismissedAt: undefined });
  await run();
  if (autoBackup.value.state === "on") {
    showToast({ text: `Automatic backup is on. Saving to “${folder.name}”.` });
  }
}

/** After a browser restart the folder may need permission again (needs a tap). */
export async function resumeAutoBackup(): Promise<void> {
  const folder = meta.value.backupFolder;
  if (!folder) return;
  // Ask straight away: the browser only shows the prompt right after a tap.
  try {
    await permission(folder, true);
  } catch (err) {
    console.error(err);
  }
  written = null;
  await run();
}

export async function turnOffAutoBackup(): Promise<void> {
  clearTimeout(timer);
  await updateMeta({ backupFolder: undefined });
  autoBackup.value = { state: "off" };
}

export function dismissBackupNudge(): Promise<boolean> {
  return updateMeta({ backupNudgeDismissedAt: new Date().toISOString() });
}
