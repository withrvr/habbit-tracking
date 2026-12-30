import { autoBackup } from "../../app/backup";
import { install, installed, installPrompt } from "../../app/pwa";
import { go } from "../../app/router";
import { habits } from "../../state/app";
import { permission } from "../../state/notices";
import { openSheet } from "../../state/sheet";
import { Icon } from "../../ui/Icon";

const BACKUP_WORDS = {
  unsupported: "By hand",
  off: "Automatic: off",
  on: "Automatic: on",
  paused: "Paused",
  failed: "Not working",
};

const NOTICE_WORDS = { default: "Off", granted: "Allowed", denied: "Blocked", unsupported: "" };

/** Only Safari on an iPhone or iPad says whether it runs from the Home Screen. */
const IS_IOS = "standalone" in navigator;

export default function Menu() {
  const habitTotal = habits.value.filter((h) => h.archivedAt === null).length;

  return (
    <div class="menu">
      <h1 class="page-heading">Menu</h1>

      <div class="menu-columns">
        <nav class="menu-links" aria-label="Manage">
          <button type="button" class="action" onClick={() => go("#/pages")}>
            <Icon name="page" size={20} />
            <span>Pages and archive</span>
            <small class="muted">
              {habitTotal} habit{habitTotal === 1 ? "" : "s"}
            </small>
            <Icon name="right" size={18} />
          </button>
          <button type="button" class="action" onClick={() => go("#/settings")}>
            <Icon name="settings" size={20} />
            <span>Settings</span>
            <Icon name="right" size={18} />
          </button>
          <button type="button" class="action" onClick={() => go("#/notifications")}>
            <Icon name="bell" size={20} />
            <span>Notifications</span>
            <small class="muted">{NOTICE_WORDS[permission.value]}</small>
            <Icon name="right" size={18} />
          </button>
          <button type="button" class="action" onClick={() => go("#/backup")}>
            <Icon name="download" size={20} />
            <span>Backup and data</span>
            <small class="muted">{BACKUP_WORDS[autoBackup.value.state]}</small>
            <Icon name="right" size={18} />
          </button>
          <button type="button" class="action" onClick={() => go("#/parts")}>
            <Icon name="clock" size={20} />
            <span>Parts of the day</span>
            <Icon name="right" size={18} />
          </button>
          <button type="button" class="action" onClick={() => go("#/templates")}>
            <Icon name="template" size={20} />
            <span>Add a page from a template</span>
            <Icon name="right" size={18} />
          </button>
          <button
            type="button"
            class="action mouse-only"
            onClick={() => openSheet({ kind: "shortcuts" })}
          >
            <Icon name="keyboard" size={20} />
            <span>Keyboard shortcuts</span>
            <kbd>?</kbd>
          </button>
        </nav>

        <nav class="menu-links" aria-label="Reports">
          <button type="button" class="action" onClick={() => go("#/report/morning")}>
            <Icon name="sun" size={20} />
            <span>Morning brief</span>
            <Icon name="right" size={18} />
          </button>
          <button type="button" class="action" onClick={() => go("#/report/eod")}>
            <Icon name="moon" size={20} />
            <span>End-of-day report</span>
            <Icon name="right" size={18} />
          </button>
          <button type="button" class="action" onClick={() => go("#/print/month")}>
            <Icon name="print" size={20} />
            <span>Print a sheet</span>
            <Icon name="right" size={18} />
          </button>
          <button type="button" class="action" onClick={() => go("#/share/summary/month")}>
            <Icon name="share" size={20} />
            <span>Share a picture</span>
            <Icon name="right" size={18} />
          </button>
        </nav>
      </div>

      <section class="block">
        <h2>Install</h2>
        {installed.value ? (
          <>
            <p class="muted">Installed. Open it from your home screen or Start menu.</p>
            {navigator.userAgent.includes("Windows") && <StartWithWindows />}
          </>
        ) : installPrompt.value ? (
          <button type="button" class="btn btn-primary" onClick={() => void install()}>
            Install the app
          </button>
        ) : IS_IOS ? (
          <>
            <p class="muted">
              In Safari: <strong>Share</strong>, then <strong>Add to Home Screen</strong>.
            </p>
            <p class="muted">
              Do it before you start. Safari may clear a page that was not opened for 7 days; the
              app on the Home Screen keeps its habits. It starts empty: a backup file brings over
              what is here.
            </p>
          </>
        ) : (
          <p class="muted">
            Use the browser menu: <strong>Install app</strong> or{" "}
            <strong>Add to Home screen</strong>.
          </p>
        )}
      </section>

      <section class="block">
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

/** Reminders come while the app runs, so it helps when Windows opens it. A page cannot ask for it. */
const StartWithWindows = () => (
  <details>
    <summary>Start it with Windows, so reminders come all day</summary>
    <p class="muted">
      In Edge, open <strong>edge://apps</strong>, press ⋯ next to Habit Tracker and choose{" "}
      <strong>Auto-start on device login</strong>.
    </p>
    <p class="muted">
      In Chrome, open <strong>chrome://apps</strong>, right-click Habit Tracker and choose{" "}
      <strong>Start app when you sign in</strong>.
    </p>
  </details>
);
