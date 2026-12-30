import { useEffect, useRef, useState } from "preact/hooks";
import {
  autoBackup,
  canShareBackup,
  chooseBackupFolder,
  downloadBackup,
  downloadContent,
  resumeAutoBackup,
  shareBackup,
  turnOffAutoBackup,
} from "../../app/backup";
import { go } from "../../app/router";
import { type FileContent, settingsFileName } from "../../domain/backup";
import { formatLong, toISODate } from "../../domain/dates";
import { type ReadResult, readFile } from "../../domain/import";
import { allData, meta, settings, today } from "../../state/app";
import {
  eraseAll,
  type FullContent,
  importSettings,
  isEmpty,
  merge,
  mergeWith,
  replaceAll,
} from "../../state/data";
import { Confirm } from "../../ui/Confirm";
import { Icon } from "../../ui/Icon";
import { Sheet } from "../../ui/Sheet";
import { SubPage } from "../../ui/SubPage";
import { showToast } from "../../ui/toast";
import { TemplateSheet } from "./Templates";

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

const localDay = (iso: string) => formatLong(toISODate(new Date(iso)));

/** Everything that goes in or out: backups, import, storage, erase (PRODUCT §17). */
export default function Backup() {
  const last = meta.value.lastBackupAt;
  const empty = isEmpty(allData());
  return (
    <SubPage title="Backup and data">
      <section class="card menu-card">
        <h2>Backup</h2>
        <p class="muted">
          Every tick is saved on this device straight away; there is no save button. A backup file
          is a second copy outside the browser, in case the browser's data is cleared.
        </p>
        <AutoBackupPanel />
        <h3 class="sub-title">Backup file by hand</h3>
        <p class="small muted">Last saved by hand: {last ? localDay(last) : "never"}.</p>
        <div class="actions start">
          <button type="button" class="btn" onClick={() => void downloadBackup()} disabled={empty}>
            <Icon name="download" size={18} /> Download backup
          </button>
          {canShareBackup() && (
            <button type="button" class="btn" onClick={() => void shareBackup()} disabled={empty}>
              <Icon name="share" size={18} /> Share…
            </button>
          )}
          <button
            type="button"
            class="btn"
            onClick={() =>
              downloadContent(
                { kind: "settings", settings: settings.value },
                settingsFileName(today.value),
              )
            }
          >
            Settings only
          </button>
        </div>
      </section>
      <ImportCard />
      <StorageCard />
      <EraseCard empty={empty} />
    </SubPage>
  );
}

// ---- import --------------------------------------------------------------------------------

type Read = Extract<ReadResult, { ok: true }>;

function ImportCard() {
  const [error, setError] = useState<string | null>(null);
  const [read, setRead] = useState<Read | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function open(file: File | undefined) {
    if (!file) return;
    setError(null);
    const result = readFile(await file.text().catch(() => ""));
    if (result.ok) setRead(result);
    else setError(result.error);
  }
  const close = () => setRead(null);
  const content = read?.content;

  return (
    <section class="card menu-card">
      <h2>Import</h2>
      <p class="muted">
        A backup, an automatic backup, settings or a template. You see what is in the file before
        anything changes.
      </p>
      <button type="button" class="btn" onClick={() => input.current?.click()}>
        Choose a file
      </button>
      <input
        ref={input}
        type="file"
        class="visually-hidden"
        tabIndex={-1}
        aria-label="File to import"
        accept=".json,application/json"
        onChange={(e) => {
          const el = e.currentTarget;
          // Emptied afterwards, so that the same file can be chosen again.
          void open(el.files?.[0]).finally(() => {
            el.value = "";
          });
        }}
      />
      {error && (
        <p class="form-error" role="alert">
          {error}
        </p>
      )}
      {read && content?.kind === "full" && (
        <FullImport content={content} read={read} onClose={close} />
      )}
      {read && content?.kind === "settings" && (
        <SettingsImport content={content} read={read} onClose={close} />
      )}
      {read && content?.kind === "template" && (
        <TemplateSheet template={content.template} onClose={close} onApplied={() => go("#/today")}>
          <Problems list={read.problems} />
        </TemplateSheet>
      )}
    </section>
  );
}

function Problems({ list }: { list: string[] }) {
  if (list.length === 0) return null;
  return (
    <div class="notice import-problems">
      <strong>Not everything in this file can be used:</strong>
      <ul>
        {list.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </div>
  );
}

function FileFacts({ read, children }: { read: Read; children: string }) {
  return (
    <>
      <p class="import-facts">
        {read.exportedAt && <>From {localDay(read.exportedAt)}: </>}
        {children}
      </p>
      <Problems list={read.problems} />
    </>
  );
}

function FullImport(props: { content: FullContent; read: Read; onClose: () => void }) {
  const { content } = props;
  const empty = isEmpty(allData());
  const { added, updated } = mergeWith(content);
  const [busy, setBusy] = useState(false);
  const facts = [
    plural(content.pages.length, "page"),
    plural(content.sections.length, "section"),
    plural(content.habits.length, "habit"),
    plural(content.entries.length, "tick"),
    plural(content.notes.length, "note"),
    plural(content.todos.length, "to-do"),
  ].join(", ");
  async function run(action: (content: FullContent) => Promise<boolean>) {
    setBusy(true);
    const ok = await action(content);
    setBusy(false);
    if (!ok) return;
    props.onClose();
    go("#/today");
  }
  return (
    <Sheet title="Import a backup" onClose={props.onClose}>
      <FileFacts read={props.read}>{`${facts}.`}</FileFacts>
      {!empty && (
        <div class="import-choice">
          <button
            type="button"
            class="btn btn-block"
            disabled={busy || added + updated === 0}
            onClick={() => void run(merge)}
          >
            Merge
          </button>
          <small class="muted">
            {added + updated === 0
              ? "Everything in the file is here already."
              : `Adds ${added.toLocaleString("en-GB")} and updates ${updated.toLocaleString("en-GB")}. The newer one wins, nothing is deleted, and your settings stay. What you deleted since the file was made comes back.`}
          </small>
        </div>
      )}
      <div class="import-choice">
        <button
          type="button"
          class={`btn btn-block ${empty ? "btn-primary" : "btn-danger"}`}
          disabled={busy}
          onClick={() => void run(replaceAll)}
        >
          {empty ? "Import" : "Replace everything"}
        </button>
        {!empty && (
          <small class="muted">
            The app becomes exactly what is in the file, settings included. What is here now is
            saved as a file first.
          </small>
        )}
      </div>
    </Sheet>
  );
}

function SettingsImport(props: {
  content: Extract<FileContent, { kind: "settings" }>;
  read: Read;
  onClose: () => void;
}) {
  const { settings: next } = props.content;
  const { dayParts, templates, ...rest } = next;
  const facts = [
    plural(Object.keys(rest).length, "setting"),
    dayParts && plural(dayParts.length, "part of the day", "parts of the day"),
    templates && plural(templates.length, "template"),
  ].filter(Boolean);
  return (
    <Sheet title="Import settings" onClose={props.onClose}>
      <FileFacts read={props.read}>{`${facts.join(", ")}.`}</FileFacts>
      <p class="muted small">
        Your own templates and parts of the day stay; a part that is in both takes the hours of the
        file.
      </p>
      <div class="actions sheet-actions">
        <button
          type="button"
          class="btn btn-primary"
          disabled={Object.keys(next).length === 0}
          onClick={() => void importSettings(next).then((ok) => ok && props.onClose())}
        >
          Use these settings
        </button>
      </div>
    </Sheet>
  );
}

// ---- storage and erase -----------------------------------------------------------------------

function StorageCard() {
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [used, setUsed] = useState<number | null>(null);
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted);
    void navigator.storage?.estimate?.().then(({ usage }) => setUsed(usage ?? null));
  }, []);
  const { entries, habits } = allData();
  return (
    <section class="card menu-card">
      <h2>Storage</h2>
      <p class="small">
        {plural(habits.length, "habit")} and {plural(entries.length, "tick")}
        {used !== null && <>, {(used / 1e6).toFixed(1)} MB with the app itself</>}.
      </p>
      <p class="small">
        {persisted === null
          ? "Checking whether the browser protects it…"
          : persisted
            ? "Protected: the browser will not clear it on its own."
            : "Not protected yet. Installing the app usually protects it."}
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
  );
}

function EraseCard({ empty }: { empty: boolean }) {
  const [asking, setAsking] = useState(false);
  const erase = async (backUp: boolean) => {
    if (backUp) await downloadBackup();
    if (await eraseAll()) go("#/today");
  };
  return (
    <section class="card menu-card">
      <h2>Erase everything</h2>
      {asking ? (
        <Confirm
          text="Delete every page, habit, tick, note, to-do and setting on this device? Backup files stay where they are."
          action="Erase"
          other={!empty && { action: "Back up, then erase", onClick: () => void erase(true) }}
          onCancel={() => setAsking(false)}
          onConfirm={() => void erase(false)}
        />
      ) : (
        <>
          <p class="muted">Start again with an empty app.</p>
          <button type="button" class="btn btn-danger" onClick={() => setAsking(true)}>
            Erase…
          </button>
        </>
      )}
    </section>
  );
}

// ---- automatic backup ------------------------------------------------------------------------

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
