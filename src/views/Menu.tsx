import { useEffect, useState } from "preact/hooks";
import {
  autoBackup,
  canShareFiles,
  chooseBackupFolder,
  downloadBackup,
  resumeAutoBackup,
  shareBackup,
  turnOffAutoBackup,
} from "../app/backup";
import { install, installed, installPrompt } from "../app/pwa";
import { go } from "../app/router";
import { formatLong, toISODate } from "../domain/dates";
import type { Theme } from "../domain/types";
import {
  activePages,
  habits,
  habitsBySection,
  meta,
  sectionsByPage,
  setTheme,
  settings,
} from "../state/app";
import { Icon } from "../ui/Icon";
import { showToast } from "../ui/toast";

const THEMES: { value: Theme; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export function Menu() {
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted);
  }, []);
  const canShare = canShareFiles();
  const last = meta.value.lastBackupAt;
  const habitTotal = habits.value.filter((h) => h.archivedAt === null).length;
  const canBackup = activePages.value.length > 0 || habitTotal > 0;
  const localDay = (iso: string) => toISODate(new Date(iso));

  return (
    <div class="menu">
      <h1 class="page-heading">Menu</h1>

      <section class="card menu-card">
        <h2>Pages</h2>
        {activePages.value.length === 0 && <p class="muted">No pages yet.</p>}
        <ul class="plain-list">
          {activePages.value.map((p) => {
            const count = (sectionsByPage.value.get(p.id) ?? []).reduce(
              (n, s) => n + (habitsBySection.value.get(s.id)?.length ?? 0),
              0,
            );
            return (
              <li key={p.id}>
                {p.emoji} {p.name} <span class="muted small">· {count} habits</span>
              </li>
            );
          })}
        </ul>
        <button type="button" class="btn" onClick={() => go("#/templates")}>
          + Add a page from a template
        </button>
        <p class="hint">Renaming, reordering and sections arrive in version 0.2.0.</p>
      </section>

      <section class="card menu-card">
        <h2>Appearance</h2>
        <fieldset class="segmented">
          <legend class="visually-hidden">Theme</legend>
          {THEMES.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={settings.value.theme === t.value}
              class={settings.value.theme === t.value ? "is-on" : ""}
              onClick={() => void setTheme(t.value)}
            >
              {t.label}
            </button>
          ))}
        </fieldset>
      </section>

      <section class="card menu-card">
        <h2>Backup</h2>
        <p class="muted">
          Every tick is saved on this device straight away; there is no save button. A backup file
          is a second copy outside the browser, in case the browser's data is cleared.
        </p>
        <AutoBackupPanel />
        <h3 class="sub-title">Backup file by hand</h3>
        <p class="small muted">
          Last saved by hand: {last ? formatLong(localDay(last)) : "never"}.
        </p>
        <div class="actions start">
          <button
            type="button"
            class="btn"
            onClick={() => void downloadBackup()}
            disabled={!canBackup}
          >
            <Icon name="download" size={18} /> Download backup
          </button>
          {canShare && (
            <button
              type="button"
              class="btn"
              onClick={() => void shareBackup()}
              disabled={!canBackup}
            >
              <Icon name="share" size={18} /> Share…
            </button>
          )}
        </div>
        <p class="hint">Importing a backup file arrives in version 0.5.0.</p>
        <p class="small">
          Storage:{" "}
          {persisted === null
            ? "checking…"
            : persisted
              ? "protected: the browser will not clear it on its own."
              : "not protected yet. Installing the app usually protects it."}
        </p>
        {persisted === false && (
          <button
            type="button"
            class="btn btn-small"
            onClick={() =>
              void navigator.storage.persist().then((ok) => {
                setPersisted(ok);
                showToast({
                  text: ok
                    ? "Storage is now protected."
                    : "The browser said no. Install the app, then try again.",
                });
              })
            }
          >
            Protect my data
          </button>
        )}
      </section>

      <section class="card menu-card">
        <h2>Install</h2>
        {installed.value ? (
          <p class="muted">Installed. Open it from your home screen or Start menu.</p>
        ) : installPrompt.value ? (
          <button type="button" class="btn btn-primary" onClick={() => void install()}>
            Install the app
          </button>
        ) : (
          <p class="muted">
            Use the browser menu: <strong>Install app</strong> or{" "}
            <strong>Add to Home screen</strong>.
          </p>
        )}
      </section>

      <section class="card menu-card">
        <h2>About</h2>
        <p>
          Habit Tracker <strong>{__APP_VERSION__}</strong>
        </p>
        <p class="muted">Nothing leaves this device: no account, no tracking, no ads.</p>
        <p>
          <a
            href="https://github.com/withrvr/habbit-tracking/issues/new/choose"
            target="_blank"
            rel="noreferrer"
          >
            Report a problem or suggest a feature
          </a>
        </p>
      </section>
    </div>
  );
}

function timeAgo(iso: string | null): string {
  if (!iso) return "not yet";
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  return formatLong(toISODate(new Date(iso)));
}

function AutoBackupPanel() {
  const s = autoBackup.value;
  if (s.state === "unsupported") {
    return (
      <p class="small">
        Automatic backup needs Chrome or Edge (Android or Windows). In this browser, save a backup
        file by hand below.
      </p>
    );
  }
  if (s.state === "off") {
    return (
      <div class="auto-backup">
        <h3 class="sub-title">Automatic backup: off</h3>
        <p class="small">
          Choose a folder once. After every change the app saves a backup file there by itself, one
          file per day, keeping the last 30 days. On Windows a OneDrive or Google Drive folder also
          puts it in the cloud.
        </p>
        <button type="button" class="btn btn-primary" onClick={() => void chooseBackupFolder()}>
          Turn on automatic backup
        </button>
      </div>
    );
  }
  return (
    <div class="auto-backup">
      <h3 class="sub-title">
        Automatic backup:{" "}
        {s.state === "on" ? "on" : s.state === "paused" ? "paused" : "not working"}
      </h3>
      <p class="small">
        Folder: <strong>{s.folder}</strong>
        {s.state === "on" && <> · last saved {timeAgo(s.lastAt)}</>}
      </p>
      {s.state === "paused" && (
        <p class="small">The browser asks again after a restart. Tap Resume to allow it.</p>
      )}
      {s.state === "failed" && <p class="small form-error">{s.message}</p>}
      <div class="actions start">
        {s.state === "paused" && (
          <button type="button" class="btn btn-primary" onClick={() => void resumeAutoBackup()}>
            Resume
          </button>
        )}
        <button type="button" class="btn btn-small" onClick={() => void chooseBackupFolder()}>
          Change folder
        </button>
        <button type="button" class="btn btn-small" onClick={() => void turnOffAutoBackup()}>
          Turn off
        </button>
      </div>
    </div>
  );
}
