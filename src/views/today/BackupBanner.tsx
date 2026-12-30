import {
  autoBackup,
  chooseBackupFolder,
  dismissBackupNudge,
  downloadBackup,
  resumeAutoBackup,
} from "../../app/backup";
import { meta, pages, settings, updateMeta } from "../../state/app";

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
  if (s.state === "on" || !hasHabits) return null;
  const never = settings.value.backupReminderDays === 0;
  if (s.state === "unsupported" || recentlyDismissed || (dismissed && never)) return <Reminder />;
  return (
    <div class="notice banner" role="status">
      <span>Keep a backup automatically in a folder on this device.</span>
      <div class="banner-actions">
        <button type="button" class="btn btn-small" onClick={() => void chooseBackupFolder()}>
          Turn on
        </button>
        <button type="button" class="btn btn-small" onClick={() => void dismissBackupNudge()}>
          Not now
        </button>
      </div>
    </div>
  );
}

/** For browsers that cannot back up by themselves, or after "Not now". */
function Reminder() {
  const { backupReminderDays: every } = settings.value;
  const { lastBackupAt, backupReminderAt } = meta.value;
  if (every === 0) return null;
  const now = Date.now();
  const daysSince = (iso: string) => Math.floor((now - Date.parse(iso)) / 86_400_000);
  // Without a backup yet, count from the first page.
  const since = lastBackupAt ?? pages.value.map((p) => p.createdAt).sort()[0];
  if (!since || daysSince(since) < every) return null;
  if (backupReminderAt && daysSince(backupReminderAt) < 1) return null;
  return (
    <div class="notice banner" role="status">
      <span>
        {lastBackupAt ? `Last backup: ${daysSince(since)} days ago.` : "There is no backup yet."}
      </span>
      <div class="banner-actions">
        <button type="button" class="btn btn-small" onClick={() => void downloadBackup()}>
          Back up now
        </button>
        <button
          type="button"
          class="btn btn-small"
          onClick={() => void updateMeta({ backupReminderAt: new Date().toISOString() })}
        >
          Tomorrow
        </button>
      </div>
    </div>
  );
}
