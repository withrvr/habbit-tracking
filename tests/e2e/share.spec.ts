import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { openDemo, openWeeks } from "./helpers.ts";

interface Written {
  text: string;
  left: number;
  right: number;
  y: number;
}

/** Keeps what is written on the picture, and what is handed to the share menu. */
async function watch(page: Page) {
  await page.addInitScript(() => {
    const all: Written[] = [];
    Object.assign(window, { written: all, shared: [] });
    const { fillText, roundRect } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y) {
      const { width } = this.measureText(text);
      const left =
        this.textAlign === "center" ? x - width / 2 : this.textAlign === "right" ? x - width : x;
      all.push({ text, left, right: left + width, y });
      fillText.call(this, text, x, y);
    };
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, ...rest) {
      // The first shape of a picture is its background.
      if (w === this.canvas.width) all.length = 0;
      roundRect.call(this, x, y, w, ...rest);
    };
    navigator.canShare = () => true;
    navigator.share = async (data) => {
      const [file] = data?.files ?? [];
      Object.assign(window, { shared: [file?.name, file?.type, (file?.size ?? 0) > 20_000] });
    };
  });
  await page.reload();
}
const written = (page: Page) =>
  page.evaluate(() => (window as unknown as { written: Written[] }).written);
const texts = async (page: Page) => (await written(page)).map((w) => w.text);
const picture = (page: Page) => page.getByRole("img", { name: /done|%|in a row/ });

test("the month as a picture has the numbers of Stats, and is saved as a PNG", async ({ page }) => {
  await openWeeks(page);
  await watch(page);
  await page.goto("./#/stats?range=week-1");
  await page.getByRole("link", { name: "Share a picture" }).click();
  await expect(picture(page)).toHaveAttribute("aria-label", /80%, 14 of 17 done/);
  await expect
    .poll(() => texts(page))
    .toEqual(expect.arrayContaining(["80%", "14 of 17 done", "4 of 7"]));
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save" }).click();
  const file = await saved;
  expect(file.suggestedFilename()).toBe("30 Nov - 6 Dec 2026.png");
  const png = readFileSync(await file.path());
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1920]);
});

test("a comparison is shared as it stands on the screen", async ({ page }) => {
  await openWeeks(page);
  await watch(page);
  await page.goto("./#/compare/week/week-1");
  await page.getByText("Same number of days").click();
  const overall = page
    .getByRole("region", { name: "Summary" })
    .getByRole("row")
    .filter({ hasText: "Overall" });
  await expect(overall).toBeVisible();
  const cells = await overall.getByRole("cell").allInnerTexts();
  await page.getByRole("link", { name: "Share a picture" }).click();
  await expect(picture(page)).toBeVisible();
  await expect
    .poll(() => texts(page))
    .toEqual(
      expect.arrayContaining(["This week vs Last week", cells[0]?.trim(), cells[1]?.trim()]),
    );
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { shared: unknown[] }).shared))
    .toEqual(["This week vs Last week.png", "image/png", true]);
});

test("names of habits can be left off", async ({ page }) => {
  await openDemo(page);
  await watch(page);
  await page.goto("./#/share/summary/month");
  await expect(picture(page)).toBeVisible();
  const has = async (part: string) => (await texts(page)).some((t) => t.includes(part));
  await expect.poll(() => has("Vitamins")).toBe(true);
  await page.getByRole("switch", { name: /^Names of habits/ }).click();
  await expect.poll(() => has("Vitamins")).toBe(false);
  expect(await has("Medicine")).toBe(true);
  // The choice stays for the next picture.
  await page.goto("./#/share/streak/coffee");
  await expect.poll(() => texts(page)).toEqual(expect.arrayContaining(["7", "🔥", "My streak"]));
  expect(await has("Black coffee")).toBe(false);
  await page.reload();
  await expect.poll(() => texts(page)).toEqual(expect.arrayContaining(["My streak"]));
  await page.getByRole("switch", { name: /^Names of habits/ }).click();
  await expect.poll(() => has("Black coffee")).toBe(true);
});

test("the longest streak is the one of those days, of pages archived since too", async ({
  page,
}) => {
  await openDemo(page, (data) => {
    const gym = data.pages.find((p) => p.id === "gym");
    if (gym) gym.archivedAt = "2026-12-01";
    // In a row until the 28th, and missed on the last two days of November.
    data.entries = data.entries.filter((e) => e.habitId !== "coffee");
    for (let day = 1; day <= 28; day++)
      data.entries.push({
        habitId: "coffee",
        date: `2026-11-${String(day).padStart(2, "0")}`,
        count: 1,
        skipped: false,
        doneAt: [null],
        updatedAt: "",
      });
  });
  await watch(page);
  await page.goto("./#/share/summary/2026-11-01..2026-11-30");
  await expect.poll(() => texts(page)).toEqual(expect.arrayContaining(["🔥 28 days"]));
  // What there is no room for is said, not dropped in silence.
  expect((await texts(page)).some((t) => /^and \d+ more$/.test(t))).toBe(true);
  await page.goto("./#/share/summary/2026-11-01..2026-11-30?show=p.gym");
  await expect.poll(() => texts(page)).toEqual(expect.arrayContaining(["🏋️ Strength"]));
  await page.goto("./#/share/summary/2025-01-01..2025-01-31");
  await expect(page.getByText("There is nothing to show here.")).toBeVisible();
});

test("no figure is cut short where letters are wider", async ({ page }) => {
  // Other phones and computers have other fonts.
  await page.addInitScript(() => {
    const context = CanvasRenderingContext2D.prototype;
    const measure = context.measureText;
    context.measureText = function (text) {
      return { width: measure.call(this, text).width * 1.6 } as TextMetrics;
    };
  });
  await openDemo(page);
  await watch(page);
  for (const hash of ["summary/year", "summary/month", "compare/week/week-1", "streak/coffee"]) {
    await page.goto(`./#/share/${hash}`);
    await expect.poll(() => texts(page)).not.toEqual([]);
    const cut = (await texts(page)).filter((t) => t.endsWith("…"));
    // Names may be.
    expect(cut.filter((t) => !/^\p{Extended_Pictographic}\S* \p{L}/u.test(t))).toEqual([]);
  }
});

test("only a running side can have the same number of days", async ({ page }) => {
  await openWeeks(page);
  await watch(page);
  await page.goto("./#/share/compare/week-1/week-2?same=1");
  await expect(picture(page)).toBeVisible();
  await expect.poll(async () => (await texts(page)).length).toBeGreaterThan(5);
  expect(await texts(page)).not.toContain("Same number of days");
  // A kept comparison keeps the choice.
  await page.goto("./#/compare/week/week-1?same=1");
  await page.getByRole("button", { name: "Keep this comparison" }).click();
  await page.goto("./#/compare/month/month-1");
  await page.getByRole("link", { name: "★ This week vs Last week" }).click();
  await expect(page).toHaveURL(/same=1$/);
  await expect(page.getByRole("switch", { name: "Same number of days" })).toBeChecked();
});

test("nothing runs off the picture, however long the names", async ({ page }) => {
  await openDemo(page, (data) => {
    for (const h of data.habits) h.name = `किताब पढ़ना ${h.name} ${"बहुत लंबा नाम ".repeat(6)}`;
    for (const p of data.pages) p.name = "Averylongpagenamewithoutanyspaces".repeat(3);
  });
  await watch(page);
  // The margin is 72. A large number starts a little before it, so that its ink stands on it.
  for (const hash of [
    "share/summary/month",
    "share/summary/year?show=p.daily",
    "share/summary/2026-10-05..2026-12-09",
    "share/summary/2010-01-01..2030-12-31",
    "share/compare/2026-11-01..2026-11-20/2026-10-05..2026-10-20",
    "share/streak/coffee",
  ]) {
    await page.goto(`./#/${hash}`);
    await expect(picture(page)).toBeVisible();
    await page.waitForTimeout(100);
    const list = await written(page);
    expect(list.length, hash).toBeGreaterThan(8);
    for (const w of list) {
      expect(w.left, `${hash} ${w.text}`).toBeGreaterThanOrEqual(52);
      expect(w.right, `${hash} ${w.text}`).toBeLessThanOrEqual(1080 - 72);
      expect(w.y, `${hash} ${w.text}`).toBeLessThan(1920 - 72);
    }
  }
});

test("a streak of a deleted habit has no picture", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/share/streak/gone");
  await expect(page.getByText("There is nothing to show here.")).toBeVisible();
});
