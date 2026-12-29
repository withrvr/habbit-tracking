import {
  autoBackup,
  chooseBackupFolder,
  dismissBackupNudge,
  resumeAutoBackup,
} from "../app/backup";
import { meta } from "../state/app";

const NUDGE_AGAIN_DAYS = 14;

/** Keeps automatic backup visible without opening Menu: resume it, or suggest turning it on. */
export function BackupBanner({ hasHabits }: { hasHabits: boolean }) {
  const s = autoBackup.value;
  if (s.state === "paused" || s.state === "failed") {
    return (
      <div class="notice banner" role="status">
        <span>
          {s.state === "paused" ? "Automatic backup is paused." : "Automatic backup stopped."}
        </span>
        <button
          type="button"
          class="btn btn-small"
          onClick={() => void (s.state === "paused" ? resumeAutoBackup() : chooseBackupFolder())}
        >
          {s.state === "paused" ? "Resume" : "Choose folder"}
        </button>
      </div>
    );
  }
  const dismissed = meta.value.backupNudgeDismissedAt;
  const recentlyDismissed =
    dismissed && Date.now() - Date.parse(dismissed) < NUDGE_AGAIN_DAYS * 86_400_000;
  if (s.state !== "off" || !hasHabits || recentlyDismissed) return null;
  return (
    <div class="notice banner" role="status">
      <span>Keep a backup automatically in a folder on this device.</span>
      <button type="button" class="btn btn-small" onClick={() => void chooseBackupFolder()}>
        Turn on
      </button>
      <button type="button" class="btn btn-small" onClick={() => void dismissBackupNudge()}>
        Not now
      </button>
    </div>
  );
}
