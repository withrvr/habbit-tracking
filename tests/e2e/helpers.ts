import type { Locator, Page } from "@playwright/test";
import { type DemoData, demoData, writeToIndexedDB } from "../../scripts/demo-data.ts";

/** Wednesday, half past six in the evening, local time. */
export const NOW = "2026-12-09T18:30:00";
export const TODAY = NOW.slice(0, 10);

/** Open the app on a fixed day. */
export async function openAt(page: Page, now = NOW, path = "./") {
  await page.clock.install({ time: new Date(now) });
  await page.goto(path);
  await page.locator("main:not([aria-busy])").waitFor();
}

/** Open the app with the demo pages: Daily, Gym and Medicine, and 75 days of ticks. */
export async function openDemo(page: Page, change?: (data: DemoData) => void) {
  await openAt(page);
  const data = demoData(TODAY);
  change?.(data);
  await page.evaluate(writeToIndexedDB, data);
  await page.reload();
  await page.locator(".habit-row").first().waitFor();
}

export const row = (page: Page, name: string) =>
  page.locator(".habit-row").and(page.getByRole("button", { name: new RegExp(`^${name},`) }));

/** A page's chip above the list. */
export const chip = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Pages" }).getByRole("button", { name: new RegExp(name) });

const isTouch = (page: Page) => page.evaluate(() => matchMedia("(pointer: coarse)").matches);

/** The score of the day, or the sum of a week or month. */
export const summary = (page: Page) => page.getByRole("region", { name: "Progress" });

/** The header of a section, by its name. */
export const section = (page: Page, name: string) =>
  page.locator(".section-toggle").filter({ hasText: name });

/** To the middle of the screen: clear of the tab bar and of the edges that scroll while dragging. */
export const toMiddle = (target: Locator) =>
  target.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

async function centre(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error("not visible");
  return { x: box.x + box.width / 3, y: box.y + box.height / 2 };
}

type Point = { x: number; y: number };

/** A finger on the Android project and a mouse on the Windows one, through real input events. */
export async function pointer(page: Page) {
  if (!(await isTouch(page))) {
    return {
      down: async (p: Point) => {
        await page.mouse.move(p.x, p.y);
        await page.mouse.down();
      },
      move: (p: Point) => page.mouse.move(p.x, p.y),
      up: () => page.mouse.up(),
    };
  }
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: Point[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  return {
    down: (p: Point) => send("touchStart", [p]),
    move: (p: Point) => send("touchMove", [p]),
    up: () => send("touchEnd", []),
  };
}

/** Hold a row and let go: opens its menu. */
export async function hold(page: Page, target: Locator) {
  await toMiddle(target);
  const at = await centre(target);
  const p = await pointer(page);
  await p.down(at);
  await page.waitForTimeout(600);
  await p.up();
}

/** Hold `from`, then drag it to just above (or below) `to`, which can be in the other column. */
export async function drag(page: Page, from: Locator, to: Locator, side: "above" | "below") {
  await toMiddle(to);
  const start = await centre(from);
  const box = await to.boundingBox();
  if (!box) throw new Error("target not visible");
  const x = box.x + box.width / 3;
  const y = side === "above" ? box.y + 3 : box.y + box.height - 3;
  const p = await pointer(page);
  await p.down(start);
  await page.waitForTimeout(600);
  for (let i = 1; i <= 10; i++) {
    await p.move({
      x: start.x + ((x - start.x) * i) / 10,
      y: start.y + ((y - start.y) * i) / 10,
    });
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(60);
  await p.up();
}

/** The habits on screen, by section, as a person reads them: "Morning: Wake, Coffee". */
export const layout = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-sort-section]")].map((s) => {
      const name = s.querySelector(".section-name")?.textContent?.replace(/[^\p{L} ]/gu, "");
      const rows = [...s.querySelectorAll(".habit-name")].map((h) => h.textContent);
      return `${name?.trim() ?? ""}: ${rows.join(", ")}`;
    }),
  );

/**
 * Two weeks worked out by hand (the same as src/domain/analysis.test.ts), from Monday
 * 30 November to today, Wednesday 9 December.
 *
 * walk, every day, 1 point:       x x x x . . x | x x .
 * gym, 3 a week, 2 points:        x . x . . . . | x . .
 * pills, twice a day, 1 point:    2 2 2 2 2 2 2 | 2 1 0
 *
 * Last week 16 of 20 points: 80%. This week 5.5 of 8: 69%.
 */
const MARKS = { walk: "xxxx..xxx.", strength: "x.x....x..", metformin: "2222222210" };

export const openWeeks = (page: Page) =>
  openDemo(page, (data) => {
    data.habits = data.habits.filter((h) => h.id in MARKS);
    for (const h of data.habits)
      h.plan = [
        {
          from: h.startDate,
          days: [0, 1, 2, 3, 4, 5, 6],
          time: { kind: "anytime" },
          doses: h.id === "metformin" ? 2 : 1,
          goal: h.id === "strength" ? { period: "week", target: 3 } : { period: "day", target: 1 },
          points: h.id === "strength" ? 2 : 1,
        },
      ];
    data.entries = Object.entries(MARKS).flatMap(([habitId, marks]) =>
      [...marks].flatMap((m, i) => {
        const count = m === "x" ? 1 : Number(m) || 0;
        const date = new Date(Date.UTC(2026, 10, 30 + i)).toISOString().slice(0, 10);
        const doneAt = Array.from({ length: count }, () => null);
        return count ? [{ habitId, date, count, skipped: false, doneAt, updatedAt: "" }] : [];
      }),
    );
  });
