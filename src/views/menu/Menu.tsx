import { autoBackup } from "../../app/backup";
import { go } from "../../app/router";
import { habits } from "../../state/app";
import { permission } from "../../state/notices";
import { openSheet } from "../../state/sheet";
import { Icon } from "../../ui/Icon";
import { Install } from "../../ui/Install";

const BACKUP_WORDS = {
  unsupported: "By hand",
  off: "Automatic: off",
  on: "Automatic: on",
  paused: "Paused",
  failed: "Not working",
};

const NOTICE_WORDS = { default: "Off", granted: "Allowed", denied: "Blocked", unsupported: "" };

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
        <Install />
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
