import { expect, test } from "@playwright/test";
import { chip, openDemo, row, summary } from "./helpers.ts";

/**
 * What every browser has to do. The other files run in Chromium only; this one also runs in
 * Firefox and in WebKit, the engine of Safari and of every browser on an iPhone or iPad.
 */

const SCREENS = [
  "today",
  "week",
  "month",
  "stats",
  "stats/habit/coffee",
  "compare/week/week-1",
  "notes",
  "menu",
  "pages",
  "parts",
  "templates",
  "settings",
  "notifications",
  "report/morning",
  "report/eod",
  "backup",
  "print/month",
  "share/summary/month",
];

test("a tick changes the day and is still there after a reload", async ({ page }) => {
  await openDemo(page);
  await expect(summary(page)).toContainText("0 of 9 done");
  await row(page, "Vitamins").click();
  await expect(summary(page)).toContainText("1 of 9 done");
  await page.reload();
  await expect(row(page, "Vitamins")).toHaveAttribute("aria-pressed", "true");
  await expect(summary(page)).toContainText("11%");
  await chip(page, "Gym").click();
  await expect(row(page, "Strength")).toBeVisible();
});

test("every screen opens, fits the window and says nothing went wrong", async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await openDemo(page);
  for (const hash of SCREENS) {
    await page.goto(`./#/${hash}`);
    await page.locator("main h1").first().waitFor();
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect.soft(over, hash).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});

test("a habit is held, renamed and shown in the app's own letters", async ({ page }) => {
  await openDemo(page);
  const wake = row(page, "Wake");
  const finger = { pointerId: 7, pointerType: "touch", isPrimary: true, bubbles: true, button: 0 };
  await wake.scrollIntoViewIfNeeded();
  const box = await wake.boundingBox();
  if (!box) throw new Error("not visible");
  const at = { ...finger, clientX: box.x + 60, clientY: box.y + 20 };
  await wake.dispatchEvent("pointerdown", at);
  await page.waitForTimeout(600);
  await wake.dispatchEvent("pointerup", at);
  await page.getByRole("dialog").getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Up early");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(row(page, "Up early")).toBeVisible();
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some((f) => f.status === "loaded");
  });
  expect(loaded).toBe(true);
});

test("light and dark keep a colour of their own", async ({ page }) => {
  await openDemo(page);
  const accent = () =>
    page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--accent").trim(),
    );
  await page.goto("./#/settings");
  const own = page
    .getByRole("region", { name: "In light" })
    .getByLabel("Any other colour", { exact: true });
  await own.fill("#00aa55");
  await expect.poll(accent).toBe("#00aa55");
  await page.getByRole("region", { name: "In dark" }).getByRole("button", { name: "Pink" }).click();
  expect(await accent()).toBe("#00aa55");
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await expect.poll(accent).toBe("#ff9ecb");
  // The filled part is as large as the day is done, in that colour.
  await page.goto("./#/today");
  await row(page, "Vitamins").click();
  const fill = page.locator(".fill").first();
  await expect(fill).toHaveCSS("--level", /^0\.11/);
  await expect(fill.locator(".fill-over")).toHaveCSS("background-color", "rgb(255, 158, 203)");
});
