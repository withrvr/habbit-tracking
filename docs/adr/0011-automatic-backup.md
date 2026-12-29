# ADR-011: Automatic backup to a folder the user picks

- Status: Accepted
- Date: 2026-12-07

## Context

Every change is saved to IndexedDB at once (ADR-002), but that copy lives inside the
browser. If the browser's data is cleared, it is gone. A backup that needs a tap
every time will not be made: the owner will not remember. There is no server
(ADR-004), and a web page cannot write files silently except through the File
System Access API. Chrome and Edge support that API on Windows, and Chrome on
Android has supported it since version 132, both targets (ADR-007).

## Decision

- **Automatic backup to a folder.** The user picks a folder once
  (`showDirectoryPicker`). The handle is stored in IndexedDB (`kv`, key `meta.backupFolder`), never in a
  backup file. About 1.5 s after any change to the data, and at once when the app is
  hidden, the app writes `habits-auto-backup-YYYY-MM-DD-<id>.json` in the backup format
  (one file per day, overwritten during that day). It keeps its newest 30 files and
  deletes older ones. Files with other names are never touched.
- **`<id>` is random per install** (`meta.backupInstallId` in `kv`). Clearing the
  browser's data gives a new id, so turning backup on again in the same folder cannot
  overwrite the copy that is needed. Two browsers can share a folder the same way.
- Nothing is written when the data has not changed since the last write.
- **Permission:** after a browser restart the folder may need permission again. Today
  then shows "Automatic backup is paused" with **Resume**, because the browser only
  asks right after a tap. Errors (folder deleted or moved, access revoked) show on
  Today and in Menu, with a plain message.
- **Suggestion:** once there are habits, Today suggests turning it on, with **Not
  now** (asked again after 14 days).
- Manual **Download** and **Share** stay, for browsers without the API and for
  copies to send elsewhere.

## Consequences

- No server and no account. On Windows a OneDrive or Google Drive folder puts the
  backup in the cloud as well.
- Brought forward from 0.5.0 to 0.1.0, because losing data matters more than any
  feature. Import arrives in 0.5.0, so until then these files are a safety copy only.
- Android picks folders through the system file picker. Whether a permission lasts
  across restarts depends on the browser, so "paused" with one-tap Resume is the
  normal case to expect there.
- Tested end to end with the origin private file system standing in for the picked
  folder.
- Files of an install that no longer exists are never deleted by the app.

## History

- 2026-12-29: added the install id to the file name. Without it, a fresh install
  replaced that day's backup from before the data was cleared. Files named without an
  id (0.1.0 before this change) stay in the folder.
- 2026-12-29: the id and every other `meta` change are now read and written in one
  database transaction. Two tabs could create different ids, and a tab with old memory
  could turn automatic backup on again.
