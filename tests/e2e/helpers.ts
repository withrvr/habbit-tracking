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

/** The header of a section, by its name. */
export const section = (page: Page, name: string) =>
  page.locator(".section-toggle").filter({ hasText: name });

/** To the middle of the screen: clear of the tab bar and of the edges that scroll while dragging. */
const toMiddle = (target: Locator) =>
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

/** Hold `from`, then drag it to just above (or below) `to`. */
export async function drag(page: Page, from: Locator, to: Locator, side: "above" | "below") {
  await toMiddle(to);
  const start = await centre(from);
  const box = await to.boundingBox();
  if (!box) throw new Error("target not visible");
  const y = side === "above" ? box.y + 3 : box.y + box.height - 3;
  const p = await pointer(page);
  await p.down(start);
  await page.waitForTimeout(600);
  for (let i = 1; i <= 10; i++) {
    await p.move({ x: start.x, y: start.y + ((y - start.y) * i) / 10 });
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
