import { effect, untracked } from "@preact/signals";
import { dayHash, go, route } from "../app/router";
import {
  isWanted,
  leftOn,
  moment,
  type Notice,
  noticeId,
  noticesBetween,
  silentPages,
} from "../domain/schedule";
import { showToast } from "../ui/toast";
import { answer } from "./answer";
import {
  commit,
  getEntry,
  habits,
  habitsInOrder,
  meta,
  minutes,
  pages,
  ready,
  settings,
  ticksBy,
  today,
  updateMeta,
} from "./app";
import { missed, permission, refreshPermission } from "./notices";
import { wordsOf } from "./reports";

/**
 * Shows each reminder when its time comes, while the app is open somewhere (ADR-006). Loaded
 * after the first screen. Only one tab does it at a time.
 */

/** A reminder this many minutes late came while the app was closed or the device slept. */
const LATE = 10;
/** More at the same minute become one notification. */
const MANY = 3;
/** When the app last looked at the clock. In localStorage: it must be written as the app closes. */
const SEEN = "habit-tracker.seen";
/** The snoozed reminders that came back already. The list itself is only written by the worker. */
const RUNG = "habit-tracker.rung";
/** Clocks go back an hour once a year. More than this was set by hand, or by travelling. */
const CLOCK_BACK = 120;

export interface NoticeData {
  notice?: Notice;
  /** When one notification stands for more. */
  notices?: Notice[];
  hash: string;
}

export const reportHash = (n: Pick<Notice, "kind" | "date">) =>
  `#/report/${n.kind === "morning" ? "morning" : "eod"}/${n.date}`;

const hashOf = (n: Notice) => (n.habitId ? `#/day/${n.date}` : reportHash(n));

export const wanted = (n: Notice) =>
  isWanted(
    n,
    habits.value.find((h) => h.id === n.habitId),
    getEntry,
  );

/** Done, when the app shows the reminder itself. */
export const doneHere = (n: Notice) =>
  commit(
    answer("done", n, {
      habits: habits.value,
      getEntry,
      settings: settings.value,
      meta: meta.value,
    }),
  );

const registration = () => navigator.serviceWorker?.getRegistration();

/**
 * Chromium forgets a notification that is being shown while the list of them is read: it stays
 * on screen, but a tap does nothing. So one at a time, in all tabs.
 */
const alone = <T>(job: () => Promise<T>): Promise<T> =>
  navigator.locks ? navigator.locks.request("habit-tracker-notifications", job) : job();

/** `actions` is known to every browser with a service worker, but not to TypeScript. */
type Options = NotificationOptions & { actions?: { action: string; title: string }[] };

/** False when the browser would not show it. */
export async function notify(title: string, body: string, tag: string, data: NoticeData) {
  // It may have been given or taken back in another tab, or in the browser's settings.
  refreshPermission();
  if (permission.value !== "granted") return false;
  const isHabit = data.notice?.habitId !== undefined;
  const options: Options = {
    body,
    tag,
    data,
    icon: "icons/icon-192.png",
    badge: "icons/badge-96.png",
    ...(isHabit && {
      actions: [
        { action: "done", title: "Done" },
        { action: "snooze", title: `Snooze ${settings.value.snoozeMinutes} min` },
      ],
    }),
  };
  try {
    const reg = await registration();
    if (!reg) return false;
    await alone(() => reg.showNotification(title, options));
    return true;
  } catch (err) {
    console.warn("Notification not shown", err);
    return false;
  }
}

async function deliver(n: Notice) {
  const { title, body } = wordsOf(n);
  if (await notify(title, body, noticeId(n), { notice: n, hash: hashOf(n) })) return;
  // Without permission it is shown inside the app, now or once somebody looks.
  if (document.visibilityState !== "visible") return keep([n]);
  const action = n.habitId
    ? { label: "Done", run: () => void doneHere(n) }
    : { label: "Open", run: () => go(hashOf(n)) };
  showToast({ text: [title, body].filter(Boolean).join(": "), action }, 30_000);
}

async function deliverAll(due: Notice[]) {
  const own = due.filter((n) => !n.habitId);
  const byHabit = due.filter((n) => n.habitId);
  for (const n of own) await deliver(n);
  for (const list of Map.groupBy(byHabit, (n) => moment(n.date, n.at)).values())
    if (list.length <= MANY) for (const n of list) await deliver(n);
    else await deliverMany(list, `${list.length} habits now`);
}

const namesOf = (list: Notice[]) =>
  [
    ...new Set(
      list.map((n) =>
        n.habitId
          ? habits.value.find((h) => h.id === n.habitId)?.name
          : n.kind === "morning"
            ? "Morning brief"
            : "End-of-day report",
      ),
    ),
  ].join(", ");

async function deliverMany(list: Notice[], title: string) {
  const last = list.at(-1);
  if (!last) return;
  const body = namesOf(list);
  if (await notify(title, body, `many|${noticeId(last)}`, { hash: "#/today", notices: list }))
    return;
  if (document.visibilityState !== "visible") return keep(list);
  showToast({ text: `${title}: ${body}` }, 30_000);
}

/** For the card in Today: one line per habit, and only the newest brief and report. */
function keep(list: Notice[]) {
  const lines = new Map([...missed.value, ...list].map((n) => [n.habitId ?? n.kind, n]));
  void updateMeta({
    missed: [...lines.values()].sort((a, b) => moment(a.date, a.at) - moment(b.date, b.at)),
  });
}

/** Snoozed reminders whose new time has come, each only once. Also in quiet hours: asked for. */
function snoozesDue(now: number): Notice[] {
  const silent = silentPages(pages.value);
  const idOf = (n: Notice) => `${noticeId(n)}@${n.at}`;
  // While its page is silent a snoozed reminder waits.
  const come = (meta.value.snoozed ?? []).filter((n) => {
    const habit = habits.value.find((h) => h.id === n.habitId);
    return (
      moment(n.date, n.at) <= now &&
      settings.value.habitReminders &&
      habit !== undefined &&
      !silent.has(habit.pageId)
    );
  });
  const rung = localStorage.getItem(RUNG) ?? "";
  localStorage.setItem(RUNG, JSON.stringify(come.map(idOf)));
  return come.filter((n) => !rung.includes(JSON.stringify(idOf(n))));
}

/** One look at the clock: show what came due since the last one. */
function check() {
  const now = moment(today.value, minutes.value);
  // By the clock on the wall, and by real time: an hour that daylight saving skips is not late.
  const [stored = Number.NaN, lookedAt = 0] = (localStorage.getItem(SEEN) ?? "NaN")
    .split(" ")
    .map(Number);
  // The hour that comes twice in autumn reminds once.
  const again = stored > now && stored - now <= CLOCK_BACK;
  localStorage.setItem(SEEN, `${again ? stored : now} ${Date.now()}`);
  const all = { habits: habits.value, pages: pages.value, settings: settings.value };
  // The first time ever, or after the clock was set back, nothing was missed.
  const planned = stored < now ? noticesBetween(stored, now, today.value, all) : [];
  const due = [...planned, ...snoozesDue(now)].filter(wanted);
  const slept = Date.now() - lookedAt > LATE * 60_000;
  const isLate = (n: Notice) => slept && moment(n.date, n.at) <= now - LATE;
  void deliverAll(due.filter((n) => !isLate(n)));
  const late = due.filter(isLate);
  if (late.length === 0) return;
  keep(late);
  // The device slept with the app in the background: nobody is looking at Today.
  if (document.visibilityState === "hidden")
    void deliverMany(late, `${late.length} reminder${late.length === 1 ? "" : "s"} while away`);
}

/** Notifications about something that is done by now go away by themselves. */
async function tidy() {
  if (permission.value !== "granted") return;
  const reg = await registration();
  const shown = reg ? await alone(() => reg.getNotifications()) : [];
  for (const s of shown) {
    const { notice, notices = notice ? [notice] : [] } = (s.data ?? {}) as Partial<NoticeData>;
    if (notices.length > 0 && !notices.some(wanted)) s.close();
  }
}

/** The number on the icon of the installed app. */
function badge() {
  const left = settings.value.badge ? leftOn(habitsInOrder.value, today.value, getEntry) : 0;
  void (left > 0 ? navigator.setAppBadge?.(left) : navigator.clearAppBadge?.())?.catch(() => {});
}

/** Look at the clock until the function it gives back is called. */
function run(): () => void {
  const stops = [
    effect(() => {
      void [today.value, minutes.value];
      if (ready.value) untracked(check);
    }),
    effect(() => {
      void [ticksBy.value, habits.value];
      untracked(() => void tidy());
    }),
    effect(badge),
  ];
  return () => {
    for (const stop of stops) stop();
  };
}

/**
 * One tab reminds: the one looked at last. It takes the lock from the tab that has it, which may
 * be frozen in the background and then would never let go.
 */
function takeTurns() {
  if (!navigator.locks) return void run();
  let mine = false;
  const hold = async (steal: boolean) => {
    let stop = () => {};
    try {
      await navigator.locks.request("habit-tracker-reminders", { steal }, () => {
        mine = true;
        stop = run();
        return new Promise(() => {});
      });
    } catch {
      // Taken by another tab. Wait in line, for when that one is closed.
      mine = false;
      stop();
      void hold(false);
    }
  };
  const visible = () => document.visibilityState === "visible";
  document.addEventListener("visibilitychange", () => {
    if (visible() && !mine) void hold(true);
  });
  void hold(visible());
}

/** A reminder names its day. If that is today, the screen moves on with the calendar. */
function plainToday() {
  const r = route.value;
  if (r.name === "day" && r.date === today.value) go(dayHash(r.date, today.value), true);
}

/** Start once the app is loaded. */
export function startReminders() {
  navigator.serviceWorker?.addEventListener("message", (e) => {
    const { hash } = (e.data ?? {}) as { hash?: unknown };
    if (typeof hash !== "string" || !hash.startsWith("#/")) return;
    go(hash);
    plainToday();
  });
  plainToday();
  takeTurns();
}
