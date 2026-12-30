import { expect, type Page, test } from "@playwright/test";
import type { DemoData } from "../../scripts/demo-data.ts";
import { chip, openAt, openDemo, row, TODAY } from "./helpers.ts";

/** Notifications of the real browser, shown and answered by the real service worker. */

test.use({ serviceWorkers: "allow", permissions: ["notifications"] });

const at = (time: string, date = TODAY) => new Date(`${date}T${time}`);

/** A habit reminds at `time`, today not done yet. */
const remind = (data: DemoData, id: string, time: string) => {
  const h = data.habits.find((x) => x.id === id);
  const plan = h?.plan[0];
  if (!h || !plan) throw new Error(`no ${id} in the demo`);
  plan.time = { kind: "at", time };
  h.reminder = { enabled: true, at: "start", nagAtEnd: false };
  data.entries = data.entries.filter((e) => e.habitId !== id || e.date !== TODAY);
};

/** Vitamins at 18:32; nothing else reminds. */
const withReminder = (data: DemoData) => remind(data, "vitamins", "18:32");

/** Open, and wait until the service worker and the scheduler are ready. */
async function openReady(page: Page, change = withReminder) {
  await openDemo(page, change);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  // Written at the first look at the clock, so not from before the last reload.
  const seen = (value?: null) =>
    page.evaluate((value) => {
      if (value === null) localStorage.removeItem("habit-tracker.seen");
      return localStorage.getItem("habit-tracker.seen");
    }, value);
  await seen(null);
  await page.reload();
  await expect.poll(() => seen()).not.toBeNull();
  await page.locator(".habit-row").first().waitFor();
}

/**
 * Let the clock run, and wait until the app has looked at it. The look waits for a lock, in real
 * time: with a clock this fast it could otherwise come minutes late.
 */
async function runPastLook(page: Page, time: string) {
  const seen = () => page.evaluate(() => localStorage.getItem("habit-tracker.seen"));
  const before = await seen();
  await page.clock.runFor(time);
  await expect.poll(seen).not.toBe(before);
}

const shown = (page: Page) =>
  page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    // The app's own lock: Chromium loses one that is shown while the list is read.
    const list = await navigator.locks.request(
      "habit-tracker-notifications",
      async () => (await reg?.getNotifications()) ?? [],
    );
    return list.map((n) => `${n.title} | ${n.body}`);
  });

/** Press a button of every notification at once, or the notifications themselves. */
async function press(page: Page, action: string) {
  const [worker] = page.context().serviceWorkers();
  if (!worker) throw new Error("no service worker");
  await worker.evaluate(async (action) => {
    // The tests are typed for a page, not for a worker.
    const { registration, NotificationEvent } = self as unknown as {
      registration: ServiceWorkerRegistration;
      NotificationEvent: new (type: string, init: object) => Event;
    };
    const list = await registration.getNotifications();
    if (list.length === 0) throw new Error("no notification");
    for (const notification of list)
      self.dispatchEvent(new NotificationEvent("notificationclick", { notification, action }));
  }, action);
}

test("a reminder comes at its time, and Done ticks the habit", async ({ page }) => {
  await openReady(page);
  await page.clock.runFor("01:50");
  expect(await shown(page)).toEqual([]);
  await page.clock.runFor("00:20");
  await expect.poll(() => shown(page)).toEqual([expect.stringMatching(/^💊 Vitamins \| 18:32/)]);
  await press(page, "done");
  await expect(row(page, "Vitamins")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => shown(page)).toEqual([]);
  // Saved, and not shown again.
  await page.reload();
  await expect(row(page, "Vitamins")).toHaveAttribute("aria-pressed", "true");
  await page.clock.runFor("02:00");
  expect(await shown(page)).toEqual([]);
});

/** The snoozed reminders in the database, after writing `value` there if given. */
const snoozed = (page: Page, value?: object[]) =>
  page.evaluate(
    (value) =>
      new Promise<{ habitId: string }[] | undefined>((resolve) => {
        const open = indexedDB.open("habit-tracker");
        open.onsuccess = () => {
          const tx = open.result.transaction("kv", "readwrite");
          const kv = tx.objectStore("kv");
          if (value) kv.put(value, "meta.snoozed");
          const get = kv.get("meta.snoozed");
          tx.oncomplete = () => {
            open.result.close();
            resolve(get.result);
          };
        };
      }),
    value,
  );

test("Snooze brings a reminder back", async ({ page }) => {
  await openReady(page);
  await page.clock.runFor("02:10");
  await expect.poll(async () => (await shown(page)).length).toBe(1);
  await press(page, "snooze");
  await expect.poll(async () => (await shown(page)).length).toBe(0);
  await expect.poll(async () => (await snoozed(page))?.[0]?.habitId).toBe("vitamins");

  // The worker has the real clock, not the page's, so the new time is set by hand: 18:47.
  await snoozed(page, [{ kind: "habit", date: TODAY, at: 18 * 60 + 47, habitId: "vitamins" }]);
  await page.reload();
  await page.locator(".habit-row").first().waitFor();
  await page.clock.runFor("14:00");
  expect(await shown(page)).toEqual([]);
  await page.clock.runFor("01:00");
  await expect.poll(() => shown(page)).toEqual([expect.stringContaining("Vitamins")]);
  // Once, also after opening the app again.
  await press(page, "");
  await page.reload();
  await page.locator(".habit-row").first().waitFor();
  await page.clock.runFor("01:00");
  expect(await shown(page)).toEqual([]);
});

test("a snoozed reminder is not lost when the app hears of it too late", async ({ page }) => {
  await openReady(page);
  await page.clock.runFor("05:00");
  await expect.poll(async () => (await shown(page)).length).toBe(1);
  await press(page, "");
  // Its new time was 18:33, and the clock has passed that already.
  await snoozed(page, [{ kind: "habit", date: TODAY, at: 18 * 60 + 33, habitId: "vitamins" }]);
  await page.evaluate(() => new BroadcastChannel("habit-tracker").postMessage("changed"));
  await expect
    .poll(async () => {
      await page.clock.runFor("00:20");
      return shown(page);
    })
    .toEqual([expect.stringContaining("Vitamins")]);
});

test("a snoozed reminder stays quiet when its page was silenced since", async ({ page }) => {
  await openReady(page, (data) => {
    withReminder(data);
    for (const p of data.pages) p.muted = true;
  });
  await snoozed(page, [{ kind: "habit", date: TODAY, at: 18 * 60 + 33, habitId: "vitamins" }]);
  await page.reload();
  await page.locator(".habit-row").first().waitFor();
  await page.clock.runFor("05:00");
  expect(await shown(page)).toEqual([]);
  // It waited for that.
  await page.goto("./#/notifications");
  await page.locator("summary").filter({ hasText: "Daily" }).click();
  await page.getByText("Reminders of this page").first().click();
  await page.clock.runFor("01:00");
  await expect.poll(() => shown(page)).toEqual([expect.stringContaining("Vitamins")]);
});

test("answers given at the same instant all count", async ({ page }) => {
  await openReady(page, (data) => {
    remind(data, "metformin", "18:32");
    const plan = data.habits.find((h) => h.id === "metformin")?.plan[0];
    if (plan) plan.doseTimes = ["18:31", "18:32"];
  });
  await page.clock.runFor("02:10");
  await expect.poll(async () => (await shown(page)).length).toBe(2);
  await press(page, "done");
  await chip(page, "Medicine").click();
  await expect(row(page, "Metformin")).toHaveAttribute("aria-pressed", "true");
});

test("more than three at once are one notification, until all are ticked", async ({ page }) => {
  const names = { wake: "Wake", coffee: "Black coffee", walk: "Walk 30 minutes" };
  await openReady(page, (data) => {
    withReminder(data);
    for (const id of Object.keys(names)) remind(data, id, "18:32");
  });
  await page.clock.runFor("02:10");
  await expect.poll(() => shown(page)).toEqual([expect.stringMatching(/^4 habits now \| .*Wake/)]);
  for (const name of Object.values(names)) await row(page, name).click();
  expect((await shown(page)).length).toBe(1);
  await row(page, "Vitamins").click();
  await expect.poll(() => shown(page)).toEqual([]);
});

test("a reminder tapped after midnight opens its own day", async ({ page }) => {
  await openReady(page, (data) => remind(data, "vitamins", "23:50"));
  await page.clock.setSystemTime(at("23:49:30"));
  await page.clock.runFor("00:50");
  await expect.poll(async () => (await shown(page)).length).toBe(1);
  await page.clock.setSystemTime(at("00:10:00", "2026-12-10"));
  await page.clock.runFor("00:20");
  await press(page, "");
  await expect(page).toHaveURL(/#\/day\/2026-12-09$/);
});

test("permission given in another tab counts here too", async ({ page, context }) => {
  await context.clearPermissions();
  await openReady(page);
  await context.grantPermissions(["notifications"]);
  await expect.poll(() => page.evaluate(() => Notification.permission)).toBe("granted");
  await page.clock.runFor("02:10");
  await expect.poll(async () => (await shown(page)).length).toBe(1);
});

test("a notification goes away once the habit is ticked in the app", async ({ page }) => {
  await openReady(page);
  await page.clock.runFor("02:10");
  await expect.poll(async () => (await shown(page)).length).toBe(1);
  await row(page, "Vitamins").click();
  await expect.poll(async () => (await shown(page)).length).toBe(0);
});

test("the morning brief and the end-of-day report come at their hour and open", async ({
  page,
}) => {
  await openReady(page, (data) => {
    data.settings = { morningBrief: true, eveningReport: true };
  });
  await page.clock.pauseAt(at("22:00:05"));
  await page.clock.resume();
  await expect.poll(() => shown(page)).toEqual([expect.stringMatching(/^🌙 Your day \| Today: /)]);
  await press(page, "");
  await expect(page).toHaveURL(new RegExp(`#/report/eod/${TODAY}$`));
  await page.getByRole("button", { name: "Done: Wake", exact: true }).click();
  await expect(page.getByRole("region", { name: "Done" })).toContainText("Wake");

  await page.clock.pauseAt(at("06:00:05", "2026-12-10"));
  await page.clock.resume();
  await expect
    .poll(() => shown(page))
    .toEqual([
      expect.stringMatching(
        /^☀️ Good morning \| Today: \d+ habits on 3 pages, first: Wake 06:00\. Yesterday: 1\//,
      ),
    ]);
  await press(page, "");
  await expect(page).toHaveURL(/#\/report\/morning\/2026-12-10$/);
  await page.getByRole("button", { name: "Open the day" }).click();
  await expect(row(page, "Wake")).toBeVisible();
});

test("what came while the app was closed is listed in Today", async ({ page }) => {
  await openReady(page, (data) => {
    withReminder(data);
    data.settings = { eveningReport: true };
  });
  // Closed at half past six, opened at half past ten.
  await page.goto("about:blank");
  await page.clock.setSystemTime(at("22:30:00"));
  await page.goto("./");
  const card = page.getByRole("region", { name: "While the app was closed" });
  await expect(card.getByRole("listitem")).toHaveText([
    /18:32.*Vitamins/,
    /22:00.*End-of-day report/,
  ]);
  expect(await shown(page)).toEqual([]);
  // Until it is dealt with, and in every tab.
  await page.reload();
  await expect(card.getByRole("listitem")).toHaveCount(2);
  await card.getByRole("button", { name: "Done: Vitamins" }).click();
  await expect(card.getByRole("listitem")).toHaveCount(1);
  await expect(row(page, "Vitamins")).toHaveAttribute("aria-pressed", "true");
  await card.getByRole("button", { name: "Hide" }).click();
  await expect(card).toHaveCount(0);
});

test("the card says when it was yesterday", async ({ page }) => {
  await openReady(page);
  await page.goto("about:blank");
  await page.clock.setSystemTime(at("07:30:00", "2026-12-10"));
  await page.goto("./");
  const card = page.getByRole("region", { name: "While the app was closed" });
  await expect(card.getByRole("listitem")).toHaveText([/yesterday, 18:32.*Vitamins/]);
  await card.getByRole("button", { name: "Done: Vitamins" }).click();
  await expect(row(page, "Vitamins")).toHaveAttribute("aria-pressed", "false");
  await page.goto(`./#/day/${TODAY}`);
  await expect(row(page, "Vitamins")).toHaveAttribute("aria-pressed", "true");
});

test("one tab reminds, however many are open", async ({ page, context }) => {
  await openReady(page);
  const other = await context.newPage();
  await openAt(other);
  await page.clock.runFor("02:10");
  await other.clock.runFor("02:10");
  await expect.poll(async () => (await shown(page)).length).toBe(1);
});

test("a tab that is stuck does not stop the others", async ({ page, context }) => {
  await openReady(page);
  const other = await context.newPage();
  await openAt(other);
  // As if it was frozen in the background: its clock stands still.
  await page.clock.pauseAt(at("18:31:00"));
  await other.clock.runFor("02:10");
  await expect.poll(async () => (await shown(other)).length).toBe(1);
});

test("quiet hours, silent pages and the switch keep it quiet", async ({ page }) => {
  await openReady(page);
  await page.goto("./#/notifications");
  await expect(page.getByText("Next: 💊 Vitamins, today at 18:32")).toBeVisible();
  await page.locator("summary").filter({ hasText: "Daily" }).click();
  await page.getByText("Reminders of this page").first().click();
  await expect(page.getByText(/^Next/)).toHaveCount(0);
  await page.getByText("Reminders of this page").first().click();
  await expect(page.getByText(/^Next/)).toBeVisible();
  await page.getByRole("switch", { name: /^Quiet hours/ }).check();
  await page.getByLabel("Quiet hours: From").fill("18:00");
  await expect(page.getByText(/^Next/)).toHaveCount(0);
  await page.clock.runFor("02:10");
  expect(await shown(page)).toEqual([]);
});

test("reminders are chosen in the habit's form or from the list", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/notifications");
  await page.locator("summary").filter({ hasText: "Daily" }).click();
  // Coffee is for any time of the day, so it gets a time to remind at.
  await page.getByRole("switch", { name: "Remind me: Black coffee" }).check();
  const line = page.getByRole("button", { name: "Edit Black coffee" });
  await expect(line).toContainText("09:00");
  await line.click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Remind at").fill("07:15");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(line).toContainText("07:15");
  await page.getByRole("button", { name: "Edit Sleep" }).click();
  await form.getByText("Remind me").click();
  await expect(form.getByRole("button", { name: "At its time" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await form.getByRole("button", { name: "Save" }).click();
  await page.reload();
  await expect(page.getByText("2 of 7 remind")).toBeVisible();
});

test("a habit that loses its time still reminds, at the hour its form shows", async ({ page }) => {
  await openReady(page);
  await page.goto("./#/notifications");
  await page.locator("summary").filter({ hasText: "Daily" }).click();
  const line = page.getByRole("button", { name: "Edit Vitamins" });
  await expect(line).toContainText("18:32");
  await line.click();
  const form = page.getByRole("dialog");
  await form.getByRole("button", { name: "Anytime", exact: true }).click();
  await expect(form.getByLabel("Remind at")).toHaveValue("09:00");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(line).toContainText("09:00");
  await expect(page.getByText("Next: 💊 Vitamins, tomorrow at 09:00")).toBeVisible();
});

test("the brief counts what Today counts, and the report knows archived pages", async ({
  page,
}) => {
  await openDemo(page, (data) => {
    const medicine = data.pages.find((p) => p.id === "medicine");
    if (medicine) medicine.archivedAt = TODAY;
    for (const h of data.habits)
      if (h.pageId === "medicine") Object.assign(h, { archivedAt: TODAY, archivedWithPage: true });
    data.entries = data.entries.filter((e) => e.habitId !== "metformin");
  });
  const text = await page.getByRole("region", { name: "Progress" }).innerText();
  const planned = /of (\d+) done/.exec(text)?.[1];
  await page.goto("./#/report/morning");
  await expect(page.getByRole("heading", { name: `${planned} habits planned` })).toBeVisible();
  await page.goto("./#/report/eod/2026-12-08");
  const open = page.getByRole("region", { name: "Still open" });
  await expect(open).toContainText("Metformin");
  await expect(open).not.toContainText("ends today");
});

test("the icon shows how many habits are left", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.setAppBadge = async (n) => {
      document.documentElement.dataset.badge = String(n);
    };
  });
  await openDemo(page);
  const badge = () => page.evaluate(() => Number(document.documentElement.dataset.badge));
  await expect.poll(badge).toBeGreaterThan(1);
  const before = await badge();
  await row(page, "Wake").click();
  await expect.poll(badge).toBe(before - 1);
});

const look = (page: Page, state: "hidden" | "visible") =>
  page.evaluate((state) => {
    Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);

test.describe("without permission", () => {
  test.use({ permissions: [] });

  test("reminders appear inside the app while it is on screen", async ({ page }) => {
    await openReady(page);
    await page.clock.runFor("02:10");
    const toast = page.getByRole("status").filter({ hasText: "Vitamins: 18:32" });
    await toast.getByRole("button", { name: "Done" }).click();
    await expect(row(page, "Vitamins")).toHaveAttribute("aria-pressed", "true");
  });

  test("a reminder shows in front of an open sheet", async ({ page }) => {
    await openReady(page);
    await page.getByRole("button", { name: "New habit" }).click();
    await page.clock.runFor("02:10");
    const sheet = page.getByRole("dialog");
    await sheet.getByText("Vitamins: 18:32").waitFor();
    await sheet.locator(".toast").getByRole("button", { name: "Done" }).click();
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(row(page, "Vitamins")).toHaveAttribute("aria-pressed", "true");
  });

  test("a reminder that nobody could see is listed in Today", async ({ page }) => {
    await openReady(page);
    await look(page, "hidden");
    // A tab in the background lets the others look at the clock first.
    await runPastLook(page, "01:30");
    await runPastLook(page, "01:00");
    await look(page, "visible");
    await expect(page.getByRole("region", { name: "While the app was closed" })).toContainText(
      "Vitamins",
    );
  });

  test("coming back to the tab shows a reminder at once", async ({ page }) => {
    await openReady(page);
    await look(page, "hidden");
    await runPastLook(page, "01:30");
    // It knows that it is 18:32, and still waits for a tab on screen. To the second, however long
    // the app took to open.
    const now = await page.evaluate(() => Date.now());
    await page.clock.runFor(new Date(`${TODAY}T18:32:02`).getTime() - now);
    await look(page, "visible");
    await page.clock.runFor(500);
    await expect(page.locator(".toast")).toContainText("Vitamins");
  });

  test("only a reminder asks for permission", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Notification, "permission", { get: () => "default" });
      Notification.requestPermission = async () => {
        document.documentElement.dataset.asked = "yes";
        return "default";
      };
    });
    await openDemo(page);
    await page.goto("./#/notifications");
    const html = page.locator("html");
    await page.getByRole("switch", { name: /^Quiet hours/ }).check();
    await expect(html).not.toHaveAttribute("data-asked");
    await page.getByRole("switch", { name: /^Morning brief/ }).check();
    await expect(html).toHaveAttribute("data-asked", "yes");
  });
});

test.describe("daylight saving", () => {
  test.use({ timezoneId: "Europe/Berlin" });

  const openOn = async (page: Page, now: string, time: string) => {
    await openReady(page, (data) => {
      remind(data, "vitamins", time);
      data.settings = { dayStartHour: 0 };
    });
    // The page's clock is in Berlin: its two in the morning may come twice, or not at all.
    await page.clock.setSystemTime(new Date(now));
    await runPastLook(page, "00:20");
  };

  test("an hour that is skipped in spring is not a reminder missed", async ({ page }) => {
    await openOn(page, "2027-03-28T00:59:00Z", "02:30");
    await page.clock.runFor("01:30");
    await expect.poll(() => shown(page)).toEqual([expect.stringContaining("Vitamins")]);
  });

  test("an hour that comes twice in autumn reminds once", async ({ page }) => {
    await openOn(page, "2027-10-31T00:29:00Z", "02:30");
    await page.clock.runFor("01:30");
    await expect.poll(() => shown(page)).toEqual([expect.stringContaining("Vitamins")]);
    await press(page, "");
    await page.clock.runFor("01:01:00");
    expect(await shown(page)).toEqual([]);
  });
});
