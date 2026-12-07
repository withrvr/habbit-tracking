import { useEffect, useState } from "preact/hooks";
import { install, installed, installPrompt } from "../app/pwa";
import { go } from "../app/router";
import { backupFileName, buildBackup } from "../domain/backup";
import { formatLong } from "../domain/dates";
import type { Theme } from "../domain/types";
import {
  activePages,
  entries,
  habits,
  habitsBySection,
  meta,
  pages,
  sections,
  sectionsByPage,
  setTheme,
  settings,
  today,
  updateMeta,
} from "../state/app";
import { Icon } from "../ui/Icon";
import { showToast } from "../ui/toast";

const THEMES: { value: Theme; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

function backupFile(): File {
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
  return new File([JSON.stringify(backup, null, 2)], backupFileName(today.value), {
    type: "application/json",
  });
}

async function downloadBackup() {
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

async function shareBackup() {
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

export function Menu() {
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted);
  }, []);
  const canShare =
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [new File(["{}"], "x.json", { type: "application/json" })] });
  const last = meta.value.lastBackupAt;
  const habitTotal = habits.value.filter((h) => h.archivedAt === null).length;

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
          Everything lives only in this browser. Save a backup file regularly: if the browser's data
          is cleared, the file is the only copy. Last backup:{" "}
          <strong>{last ? formatLong(last.slice(0, 10)) : "never"}</strong>.
        </p>
        <div class="actions start">
          <button
            type="button"
            class="btn btn-primary"
            onClick={() => void downloadBackup()}
            disabled={habitTotal === 0}
          >
            <Icon name="download" size={18} /> Download backup
          </button>
          {canShare && (
            <button
              type="button"
              class="btn"
              onClick={() => void shareBackup()}
              disabled={habitTotal === 0}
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
