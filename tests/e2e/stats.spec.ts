import { expect, type Page, test } from "@playwright/test";
import { hold, openDemo, row, section, TODAY } from "./helpers.ts";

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

const openWeeks = (page: Page) =>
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

const card = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const line = (page: Page, table: string, name: string | RegExp) =>
  card(page, table).getByRole("row").filter({ hasText: name });
const cells = async (page: Page, table: string, name: string | RegExp) => {
  await line(page, table, name).waitFor();
  const texts = await line(page, table, name).getByRole("cell").allInnerTexts();
  return texts.map((t) => t.replace(/\s+/g, " ").trim());
};

test("this week against last week matches the numbers worked out by hand", async ({ page }) => {
  await openWeeks(page);
  await page.getByRole("link", { name: "Stats" }).click();
  await page.getByRole("link", { name: "Compare" }).click();
  const summary = (name: string) => cells(page, "Summary", name);
  expect(await summary("Overall")).toEqual(["69%", "80%", "down 11 pp ▼ 11 pp (-13.7%)"]);
  expect(await summary("Points")).toEqual(["5.5", "16", "down 10.5 ▼ 10.5 (-65.6%)"]);
  expect((await summary("Perfect days")).slice(0, 2)).toEqual(["1 of 3", "4 of 7"]);

  // Monday to Wednesday on both sides: walk 3, gym 2×2, pills 3 of 3+4+3 last week.
  await page.getByText("Same number of days").click();
  await expect(line(page, "Summary", "Overall")).toContainText("100%");

  // Pages open to sections and habits.
  const table = card(page, "Page by page");
  await table.getByRole("button", { name: /Gym/ }).click();
  await table
    .getByRole("button", { name: /Upper|Lower|Main|General|Strength|Gym/ })
    .last()
    .click();
  await expect(table.getByRole("link", { name: /Strength/ })).toBeVisible();
});

test("swap, change, narrow and keep a comparison", async ({ page }) => {
  await openWeeks(page);
  await page.goto("./#/compare/week/week-1");
  await page.getByRole("button", { name: "Swap the two sides" }).click();
  await expect(page).toHaveURL(/#\/compare\/week-1\/week$/);
  await expect(line(page, "Summary", "Overall")).toContainText("▲ 11 pp (+15.9%)");
  await page.getByRole("button", { name: "Second side: earlier" }).click();
  await expect(page).toHaveURL(/#\/compare\/week-1\/week-1$/);

  await page.getByRole("button", { name: /^First side: Last week/ }).click();
  await page.getByRole("dialog").getByLabel("From").fill("2026-12-01");
  await page.getByRole("dialog").getByLabel("To").fill("2026-12-02");
  await page.getByRole("dialog").getByRole("button", { name: "Show", exact: true }).click();
  await expect(page).toHaveURL(/compare\/2026-12-01\.\.2026-12-02\/week-1$/);

  await page.getByRole("button", { name: /^Filter: Whole day/ }).click();
  await page
    .getByRole("dialog")
    .getByLabel(/Medicine/)
    .first()
    .check();
  await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
  await expect(page).toHaveURL(/\?show=p\.medicine$/);
  await page.getByRole("button", { name: "Keep this comparison" }).click();
  await page.goto("./#/compare/month/month-1");
  await page.reload();
  await page.getByRole("link", { name: /^★ 1 Dec 2026/ }).click();
  await expect(page.getByRole("button", { name: /^Filter: 💊 Medicine/ })).toBeVisible();
  await page.getByRole("button", { name: "Keep this comparison" }).click();
  await expect(page.getByRole("link", { name: /^★/ })).toHaveCount(0);
});

test("a wrong tick is mended from the comparison, which follows at once", async ({ page }) => {
  await openWeeks(page);
  await page.goto("./#/compare/week/week-1");
  const table = card(page, "Page by page");
  await table.getByRole("button", { name: /Daily/ }).click();
  await table.getByRole("button", { expanded: false }).first().click();
  await table.getByRole("link", { name: /Walk/ }).click();
  await page.getByRole("button", { name: /^Walk 30 minutes, Wed, 9 Dec 2026, not done/ }).click();
  await page.goBack();
  // 6.5 of 8 points.
  await expect(line(page, "Summary", "Overall")).toContainText("81%");
});

test("stats: tiles, filter and the plan line", async ({ page }) => {
  await openWeeks(page);
  await page.goto("./#/stats?range=week");
  const tile = (name: string) => page.locator(".tile").filter({ hasText: name });
  await expect(tile("This week")).toContainText("69%");
  await expect(tile("This week")).toContainText("11 pp vs last week");
  await expect(tile("Perfect days")).toContainText("1 of 3");

  const chart = card(page, "Plan and done");
  // The line of the plan, on every view and gone from all of them with the switch.
  const plans = chart.locator(".tone-plan .line");
  for (const view of ["%", "Daily", "Total"]) {
    await chart.getByRole("button", { name: view, exact: true }).click();
    await expect(plans, view).toHaveCount(1);
  }
  // 5.5 points where 3 of 7 days should have brought 20 × 3 ÷ 7.
  await expect(chart).toContainText("At this pace: 64% of the plan for this week.");
  await expect(page.getByRole("switch", { name: "Plan" })).toBeChecked();
  await chart.locator(".plan-switch").click();
  await expect(page.locator(".tone-plan")).toHaveCount(0);
  await page.reload();
  await expect(card(page, "Week by week")).toBeVisible();
  await expect(page.locator(".tone-plan")).toHaveCount(0);

  // The table says the same as the chart.
  await chart.getByRole("button", { name: "Total" }).click();
  await chart.getByRole("button", { name: "Table" }).click();
  await expect(chart.getByRole("row").filter({ hasText: "Sun, 13 Dec" })).toContainText("20");
  await expect(chart.getByRole("row").filter({ hasText: "Wed, 9 Dec" })).toContainText("5.5");

  await page.getByRole("button", { name: /^Filter/ }).click();
  await page.getByRole("dialog").getByLabel(/Gym/).first().check();
  await page.keyboard.press("Escape");
  await expect(tile("This week")).toContainText("100%");
});

test("charts work with the keyboard and say what they show", async ({ page }) => {
  await openWeeks(page);
  await page.goto("./#/stats?range=week-1");
  const chart = page.getByRole("slider", { name: /^Score, last week/ });
  await chart.focus();
  await expect(chart).toHaveAttribute("aria-valuetext", /^Sun, 6 Dec 2026, done 50%/);
  await page.keyboard.press("Home");
  await expect(chart).toHaveAttribute("aria-valuetext", /^Mon, 30 Nov 2026, done 100%/);
  await expect(page.locator(".tooltip")).toContainText("100%");
  const year = page.getByRole("slider", { name: "Score of each day" });
  await year.focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/day\/2026-12-05$/);
});

test("the table sorts by any column and back to the order of the pages", async ({ page }) => {
  await openWeeks(page);
  await page.goto("./#/stats?range=week-1");
  const table = card(page, "Page by page");
  await expect(table).toBeVisible();
  const names = async () =>
    (await table.locator("tbody th").allInnerTexts()).map((t) => t.replace(/[^\w]/g, ""));
  expect(await names()).toEqual(["Daily", "Gym", "Medicine"]);
  await table.getByRole("button", { name: "Sort by percent" }).click();
  expect(await names()).toEqual(["Medicine", "Daily", "Gym"]);
  await table.getByRole("button", { name: "Sort by percent" }).click();
  expect(await names()).toEqual(["Gym", "Daily", "Medicine"]);
  await table.getByRole("button", { name: "Sort by percent" }).click();
  expect(await names()).toEqual(["Daily", "Gym", "Medicine"]);
});

test("a habit's own page: streaks, goals and ticks to mend", async ({ page }) => {
  await openWeeks(page);
  await hold(page, row(page, "Walk 30 minutes"));
  await page.getByRole("button", { name: "Stats", exact: true }).click();
  await expect(page).toHaveURL(/#\/stats\/habit\/walk$/);
  const tile = (name: string) => page.locator(".tile").filter({ hasText: name });
  await expect(tile("Streak")).toContainText("🔥 3");
  await expect(tile("Streak")).toContainText("best 4");
  await expect(card(page, "Streaks")).toContainText("4 days (best)");
  const ticks = card(page, "Ticks");
  await ticks.getByRole("button", { name: /Sat, 5 Dec 2026/ }).click();
  await ticks.getByRole("button", { name: /Fri, 4 Dec 2026/ }).click();
  await expect(tile("Streak")).toContainText("🔥 9");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(section(page, "Morning")).toBeVisible();
});

test("a hand-typed address never breaks a screen", async ({ page }) => {
  await openDemo(page);
  for (const hash of [
    "stats?range=nonsense&show=p.gone",
    "stats?range=%E0%A4%A",
    "stats/habit/gone",
    "compare/x/%",
    "compare/2020/2019",
    "compare/9999/week",
    "stats?range=9999",
    "stats?range=9999d-999",
    "stats?range=2026-01-01..9999-12-30",
  ]) {
    await page.goto(`./#/${hash}`);
    await expect(page.locator("main h1"), hash).toBeVisible();
  }
  await page.goto(`./#/stats?range=2020`);
  await expect(page.getByText("Nothing was tracked in 2020.")).toBeVisible();
  expect(TODAY).toBe("2026-12-09");
});

test("a week or month is typed in full before it is taken", async ({ page }) => {
  await openWeeks(page);
  await page.goto("./#/stats?range=week");
  await page.getByRole("button", { name: /^Range: This week/ }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("A month", { exact: true }).fill("2026-11");
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "Show: A month" }).click();
  await expect(page).toHaveURL(/range=2026-11$/);
  await expect(page.getByRole("button", { name: /^Range: Last month/ })).toBeVisible();
});

test("a filter on something deleted says so", async ({ page }) => {
  await openWeeks(page);
  await page.goto("./#/stats?show=p.gone");
  await expect(page.getByRole("button", { name: "Filter: Deleted page. Change" })).toBeVisible();
  await expect(page.getByText(/^Nothing was tracked here/)).toBeVisible();
});

test("days before the first habit are no chance to be perfect", async ({ page }) => {
  await openDemo(page, (data) => {
    data.entries = [];
    for (const h of data.habits) {
      h.startDate = TODAY;
      h.plan = h.plan.map((p) => ({ ...p, from: TODAY }));
    }
  });
  await page.goto("./#/compare/week/week-1");
  expect((await cells(page, "Summary", "Perfect days")).slice(0, 2)).toEqual(["0 of 1", "–"]);
});

test("the year scrolls along with the keyboard", async ({ page }) => {
  await openWeeks(page);
  await page.goto("./#/stats?range=week");
  const year = page.getByRole("slider", { name: "Score of each day" });
  await year.focus();
  const active = year.locator(".is-active");
  for (const key of ["Home", "End"]) {
    await page.keyboard.press(key);
    await expect(active).toBeInViewport();
  }
  for (let i = 0; i < 30; i++) await page.keyboard.press("ArrowLeft");
  await expect(active).toBeInViewport();
});

test("every address of the stats offers a first habit when there is none", async ({ page }) => {
  for (const hash of ["stats", "compare/week/week-1", "stats/habit/gone"]) {
    await page.goto(`./#/${hash}`);
    await expect(page.getByRole("heading", { name: "Let's build your day" })).toBeVisible();
  }
});
