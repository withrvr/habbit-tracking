import { useEffect } from "preact/hooks";
import { addDays } from "../../domain/dates";
import { reminderFor } from "../../domain/factory";
import { planOn } from "../../domain/plan";
import { hasStart, moment, noticesOn, REMIND_AT } from "../../domain/schedule";
import { SETTING_GROUPS } from "../../domain/settings";
import { clockText, timeLabel, toTime } from "../../domain/times";
import type { Habit, Page, Settings } from "../../domain/types";
import { updateHabit, updatePage } from "../../state/actions";
import {
  activePages,
  habits,
  habitsInOrder,
  minutes,
  pages,
  settings,
  today,
} from "../../state/app";
import { askPermission, type Permission, permission, refreshPermission } from "../../state/notices";
import { notify, wanted } from "../../state/reminders";
import { wordsOf } from "../../state/reports";
import { openSheet } from "../../state/sheet";
import { Fields } from "../../ui/forms/SettingFields";
import { SubPage } from "../../ui/SubPage";
import { showToast } from "../../ui/toast";

const FIELDS = SETTING_GROUPS.find((g) => g.id === "notifications")?.fields ?? [];

const REMINDS = new Set<keyof Settings>(["habitReminders", "morningBrief", "eveningReport"]);

const STATE: Record<Permission, string> = {
  granted:
    "Allowed in this browser. They come while the app is open: in a tab, or as an installed app, even minimised.",
  default: "This browser has not been asked yet.",
  denied:
    "Blocked in this browser. Allow them for this site: tap the icon left of the address, or on Android Settings → Apps → the app → Notifications. Everything else works without them.",
  unsupported:
    "This browser cannot show notifications. While the app is on screen, reminders appear inside it.",
};

/** What reminds, when, and for which habits (PRODUCT §15). */
export default function Notifications() {
  useEffect(() => {
    refreshPermission();
    document.addEventListener("visibilitychange", refreshPermission);
    return () => document.removeEventListener("visibilitychange", refreshPermission);
  }, []);
  return (
    <SubPage title="Notifications">
      <section class="block" aria-label="Permission">
        <h2>On this device</h2>
        <p class="muted">{STATE[permission.value]}</p>
        {permission.value === "default" && (
          <button type="button" class="btn btn-primary" onClick={() => void askPermission()}>
            Allow notifications
          </button>
        )}
        {permission.value === "granted" && (
          <button type="button" class="btn" onClick={() => void test()}>
            Send a test
          </button>
        )}
        <Next />
      </section>

      <section class="block settings" aria-label="What reminds">
        <Fields
          fields={FIELDS}
          // Asked when a reminder is switched on, never before.
          onChange={(key, value) => {
            if (value === true && REMINDS.has(key)) void askPermission();
          }}
        />
      </section>

      {settings.value.habitReminders && (
        <section class="block settings" aria-label="Which habits">
          <h2>Which habits</h2>
          {activePages.value.map((p) => (
            <PageReminders key={p.id} page={p} />
          ))}
        </section>
      )}

      <section class="block" aria-label="Tips">
        <h2>So that they arrive</h2>
        <ul class="tips muted">
          <li>
            <strong>Windows:</strong> install the app, then let it start when you sign in: in Edge
            under <em>edge://apps</em>, in Chrome under <em>chrome://apps</em> (right-click the
            app). Minimise it instead of closing it.
          </li>
          <li>
            <strong>Android:</strong> reminders come while the app is open or was used a short time
            ago. The phone may put it to sleep; Today then shows what was missed.
          </li>
          <li>
            <strong>iPhone and iPad:</strong> only the app on the Home Screen can show them (Safari:
            Share, then Add to Home Screen), and only while it is open.
          </li>
          <li>Nothing is sent anywhere, so nothing can wake the app once it is closed.</li>
        </ul>
      </section>
    </SubPage>
  );
}

async function test() {
  const shown = await notify("Habit Tracker", "Notifications work. 🎉", "test", {
    hash: "#/notifications",
  });
  if (!shown)
    showToast({
      kind: "error",
      text: "The browser did not show it. Reload the app once, and check that the system allows notifications of this browser.",
    });
}

/** The next one, so that it is clear what to expect. */
function Next() {
  const now = moment(today.value, minutes.value);
  const all = { habits: habits.value, pages: pages.value, settings: settings.value };
  // Yesterday too: its night can end after midnight.
  const next = [-1, 0, 1]
    .map((n) => addDays(today.value, n))
    .flatMap((d) => noticesOn(d, all))
    .sort((a, b) => moment(a.date, a.at) - moment(b.date, b.at))
    .find((n) => moment(n.date, n.at) > now && wanted(n));
  if (!next) return null;
  // By the calendar on the wall, whatever hour the day starts at.
  const dayOf = (at: number) => Math.floor(at / 1440);
  const day = dayOf(moment(next.date, next.at)) === dayOf(now) ? "today" : "tomorrow";
  return (
    <p class="small">
      Next: {wordsOf(next).title}, {day} at {clockText(toTime(next.at), settings.value.clock)}
    </p>
  );
}

function PageReminders({ page }: { page: Page }) {
  const list = habitsInOrder.value.filter((h) => h.pageId === page.id && !h.archivedAt);
  const on = list.filter((h) => h.reminder.enabled).length;
  return (
    <details class="more">
      <summary>
        {page.emoji} {page.name}
        <small class="muted">
          {" "}
          {page.muted ? "silent" : `${on} of ${list.length} remind${on === 1 ? "s" : ""}`}
        </small>
      </summary>
      <label class="switch-line">
        <span>
          Reminders of this page
          <small class="hint">Off silences all of its habits.</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-checked={!page.muted}
          checked={!page.muted}
          onChange={() => void updatePage(page, { muted: page.muted ? undefined : true })}
        />
      </label>
      {!page.muted && list.map((h) => <HabitReminder key={h.id} habit={h} />)}
    </details>
  );
}

function HabitReminder({ habit }: { habit: Habit }) {
  const { enabled, at, customTime } = habit.reminder;
  const plan = planOn(habit, today.value);
  const own = hasStart(plan, settings.value);
  const when =
    at === "start" && own
      ? timeLabel(plan, settings.value)
      : clockText(customTime ?? REMIND_AT, settings.value.clock);
  const name = `${habit.emoji} ${habit.name}`.trim();
  return (
    <div class="switch-line">
      <button
        type="button"
        class="link-line"
        aria-label={`Edit ${habit.name}`}
        onClick={() => openSheet({ kind: "edit-habit", id: habit.id })}
      >
        <span dir="auto">{name}</span>
        <small class="muted">{when}</small>
      </button>
      <input
        type="checkbox"
        role="switch"
        aria-label={`Remind me: ${habit.name}`}
        aria-checked={enabled}
        checked={enabled}
        onChange={() => {
          if (!enabled) void askPermission();
          void updateHabit(habit, { reminder: reminderFor(habit.reminder, !enabled, own) });
        }}
      />
    </div>
  );
}
