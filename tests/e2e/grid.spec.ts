import { expect, type Locator, type Page, test } from "@playwright/test";
import { drag, hold, openAt, openDemo, row, summary, TODAY } from "./helpers.ts";

const cell = (page: Page, habit: string, day: string) =>
  page.getByRole("button", { name: new RegExp(`^${habit}, ${day}`) });
/** Up or down to it only: the days of a month must be in view by themselves. */
const level = (target: Locator) =>
  target.evaluate((el) =>
    window.scrollBy({
      top: el.getBoundingClientRect().top - window.innerHeight / 2,
      behavior: "instant",
    }),
  );

test("ticks a past day in the week grid, and Today agrees", async ({ page }) => {
  await openDemo(page);
  await page.getByRole("link", { name: "Week" }).click();
  await expect(
    page.getByRole("button", { name: /This week|Showing 7 – 13 Dec 2026/ }),
  ).toBeVisible();
  const before = await summary(page).innerText();
  const monday = cell(page, "Wake", "Mon, 7 Dec");
  await expect(monday).toHaveAttribute("aria-pressed", "false");
  await monday.click();
  await expect(monday).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => summary(page).innerText()).not.toBe(before);
  await page.goto("./#/day/2026-12-07");
  await expect(row(page, "Wake")).toHaveAttribute("aria-pressed", "true");
});

test("a month opens at today, and its first days can be fixed from there", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/month/2026-12");
  await level(cell(page, "Wake", "Wed, 9 Dec"));
  await expect(cell(page, "Wake", "Wed, 9 Dec")).toBeInViewport({ ratio: 1 });
  const first = cell(page, "Black coffee", "Tue, 1 Dec");
  const was = await first.getAttribute("aria-pressed");
  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", was === "true" ? "false" : "true");
  // Future days cannot be ticked, and rest days say so.
  await expect(cell(page, "Wake", "Thu, 10 Dec")).toHaveCount(0);
  await expect(cell(page, "News & article", "Sat, 5 Dec")).toHaveAccessibleName(/not planned/);
  // Pages filter the grid.
  await page
    .getByRole("navigation", { name: "Pages" })
    .getByRole("button", { name: /Gym/ })
    .click();
  await expect(cell(page, "Strength", "Mon, 7 Dec")).toBeVisible();
  await expect(cell(page, "Wake", "Mon, 7 Dec")).toHaveCount(0);
});

test("a skipped day leaves the score and can be taken back", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/week");
  const target = cell(page, "Wake", "Mon, 7 Dec");
  await expect(summary(page)).toContainText("of 27 done");
  await hold(page, target);
  await page.getByRole("button", { name: "Skip this day" }).click();
  await expect(target).toHaveAccessibleName(/skipped/);
  await expect(summary(page)).toContainText("of 26 done");
  await page.goto("./#/day/2026-12-07");
  await expect(row(page, "Wake")).toHaveAccessibleName(/skipped/);
  await hold(page, row(page, "Wake"));
  await page.getByRole("button", { name: "Do not skip this day" }).click();
  await expect(row(page, "Wake")).toHaveAccessibleName(/not done/);
});

test("habits move between sections in the grid too", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/week");
  const name = (h: string) => page.locator(".grid-habit", { hasText: h });
  await drag(page, name("Wake"), name("Vitamins"), "above");
  await expect(page.locator(".grid-habit .habit-name")).toHaveText([
    "Black coffee",
    "Walk 30 minutes",
    "Wake",
    "Vitamins",
    "News & article",
    "किताब पढ़ना (read)",
    "Sleep",
  ]);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("any day, week or month is two taps away, and Back returns", async ({ page }) => {
  await openDemo(page);
  const title = page.getByRole("button", { name: /^Choose a date/ });
  await title.click();
  await expect(page.getByRole("button", { name: /Tue, 8 Dec 2026, \d+% done/ })).toBeVisible();
  await page.getByRole("button", { name: /^Wed, 2 Dec 2026/ }).click();
  await expect(page).toHaveURL(/#\/day\/2026-12-02$/);
  await title.click();
  await page.getByRole("button", { name: "Open week 49" }).click();
  await expect(page).toHaveURL(/#\/week\/2026-W49$/);
  await title.click();
  await page.getByLabel("Month", { exact: true }).selectOption("October");
  await page.getByRole("button", { name: "Open October 2026" }).click();
  await expect(page).toHaveURL(/#\/month\/2026-10$/);
  await expect(page.getByRole("button", { name: /^Choose a date.*October 2026/ })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/#\/week\/2026-W49$/);
  await page.getByRole("button", { name: "Previous week" }).click();
  await expect(page).toHaveURL(/#\/week\/2026-W48$/);
  await page.getByRole("button", { name: "Back to this week" }).click();
  await expect(page).toHaveURL(/#\/week\/2026-W50$/);
});

test("arrow keys walk the grid", async ({ page, isMobile }) => {
  test.skip(isMobile, "needs a keyboard");
  await openDemo(page);
  await page.goto("./#/week");
  await cell(page, "Wake", "Wed, 9 Dec").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(cell(page, "Wake", "Tue, 8 Dec")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(cell(page, "Black coffee", "Tue, 8 Dec")).toBeFocused();
  const coffee = cell(page, "Black coffee", "Tue, 8 Dec");
  const was = await coffee.getAttribute("aria-pressed");
  await page.keyboard.press("Space");
  await expect(coffee).toHaveAttribute("aria-pressed", was === "true" ? "false" : "true");
});

test("the arrow keys never leave the focus behind the names", async ({ page, isMobile }) => {
  test.skip(isMobile, "needs a keyboard");
  await page.setViewportSize({ width: 1000, height: 800 });
  await openDemo(page);
  await page.goto("./#/month/2026-11");
  await cell(page, "Wake", "Mon, 30 Nov").focus();
  const names = await page.locator(".grid tbody th[scope=row]").first().boundingBox();
  const edge = (names?.x ?? 0) + (names?.width ?? 0);
  for (let day = 29; day >= 1; day--) {
    await page.keyboard.press("ArrowLeft");
    const focus = cell(page, "Wake", `\\w+, ${day} Nov`);
    await expect(focus).toBeFocused();
    expect((await focus.boundingBox())?.x).toBeGreaterThanOrEqual(edge);
  }
  // At the first day it stays on the squares.
  await page.keyboard.press("ArrowLeft");
  await expect(cell(page, "Wake", "Sun, 1 Nov")).toBeFocused();
});

test("skipping a done day can be undone", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/week");
  const target = cell(page, "Black coffee", "Tue, 8 Dec");
  await expect(target).toHaveAccessibleName(/, done/);
  await hold(page, target);
  await page.getByRole("button", { name: "Skip this day" }).click();
  await expect(target).toHaveAccessibleName(/skipped/);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(target).toHaveAccessibleName(/, done/);
});

test("Clear the tick clears a half-taken extra", async ({ page }) => {
  await openDemo(page, (data) => {
    const m = data.habits.find((h) => h.id === "wake");
    if (m) m.plan = m.plan.map((v) => ({ ...v, days: [0], doses: 2 }));
  });
  await page.goto("./#/week");
  const target = cell(page, "Wake", "Tue, 8 Dec");
  await target.click();
  await expect(target).toHaveAccessibleName(/extra/);
  await hold(page, target);
  await page.getByRole("button", { name: "Clear the tick" }).click();
  await expect(target).toHaveAccessibleName(/not planned/);
});

for (const width of [320, 360]) {
  test(`every tab and the whole week fit a phone ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await openDemo(page, (data) => {
      const s = data.sections.find((x) => x.id === "office");
      if (s) s.name = "Before going to the office on weekdays";
    });
    await page.goto("./#/week");
    for (const tab of await page.getByRole("navigation", { name: "Main" }).getByRole("link").all())
      await expect(tab).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await level(cell(page, "Wake", "Wed, 9 Dec"));
    await expect(cell(page, "Wake", "Wed, 9 Dec")).toBeInViewport({ ratio: 1 });
  });
}

test("the grid without any habits offers the start screen", async ({ page }) => {
  await openAt(page, undefined, "./#/week");
  await expect(page.getByRole("button", { name: /Start empty|Add my first habit/ })).toBeVisible();
});

test("a wide screen keeps the day beside every screen", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have a bar only");
  await openDemo(page);
  await row(page, "Wake").click();
  const nav = page.getByRole("navigation", { name: "Main" });
  for (const name of ["Week", "Month", "Stats", "Notes", "Menu"]) {
    await nav.getByRole("link", { name, exact: true }).click();
    await expect(nav.locator("[aria-current=page]")).toHaveText(name);
    await expect(page.getByRole("region", { name: "Today so far" })).toContainText("1 of 9 done");
  }
  // On another day it is that day.
  await page.goto("./#/day/2026-12-08");
  await expect(summary(page)).toContainText("8 Dec");
});

test("the days of a week and a month say how much was done, and open", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/week");
  const week = page.getByRole("navigation", { name: "Days of the week" });
  await expect(week.getByRole("link")).toHaveCount(7);
  await expect(week.getByRole("link", { name: /^Thu, 10 Dec 2026$/ })).toBeVisible();
  await week.getByRole("link", { name: /^Tue, 8 Dec 2026, \d+%/ }).click();
  await expect(page).toHaveURL(/#\/day\/2026-12-08$/);
  await page.goto("./#/month/2026-12");
  const month = page.getByRole("navigation", { name: "Days of the month" });
  // Whole weeks, from Monday 30 November to Sunday 3 January.
  await expect(month.getByRole("link")).toHaveCount(35);
  await month.getByRole("link", { name: /^Wed, 2 Dec 2026, \d+%/ }).click();
  await expect(page).toHaveURL(/#\/day\/2026-12-02$/);
});

test("on a wide screen the week fits its card, whatever day it starts on", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a phone scrolls the days");
  await openDemo(page);
  for (const day of ["Monday", "Sunday", "Saturday"]) {
    await page.goto("./#/settings");
    await page.getByRole("region", { name: "Calendar and time" }).getByText(day).click();
    await page.goto("./#/week");
    const box = page.locator(".grid-scroll");
    await box.waitFor();
    expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth), day).toBe(0);
  }
});

const SCREENS = [
  "today",
  "week",
  "month",
  "notes",
  "menu",
  "pages",
  "parts",
  "templates",
  "settings",
  "backup",
  "stats",
  "stats?range=365d",
  "stats/habit/metformin",
  "compare/year/year-1",
  "notifications",
  "report/morning",
  "report/eod",
  "print/month?page=all",
  "print/week",
  "share/summary/month",
  "share/compare/week/week-1",
];

/** Pixels that every screen sticks out of the window. */
async function expectToFit(page: Page) {
  for (const hash of SCREENS) {
    await page.goto(`./#/${hash}`);
    await page.locator("main h1, main .day-head").first().waitFor();
    await page.evaluate(() => {
      for (const d of document.querySelectorAll("main details")) d.setAttribute("open", "");
    });
    const wide = await page.evaluate(() => {
      const { clientWidth, scrollWidth } = document.documentElement;
      if (scrollWidth <= clientWidth) return [];
      const out = [...document.querySelectorAll("main *")].filter(
        (e) => e.getBoundingClientRect().right > clientWidth,
      );
      return [`${scrollWidth}`, ...out.map((e) => `${e.tagName}.${e.className}`)];
    });
    expect.soft(wide, hash).toEqual([]);
  }
}

test("no screen is wider than the window", async ({ page }) => {
  await openDemo(page);
  await expectToFit(page);
});

test("nor with a small phone and names without a space", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openDemo(page, (data) => {
    const long = "व्यायामW".repeat(12);
    for (const list of [data.habits, data.pages, data.sections])
      for (const x of list) x.name = `${x.name}${long}`;
    for (const n of data.notes) n.text += long;
    for (const t of data.todos) Object.assign(t, { text: t.text + long, date: TODAY });
    const [habit] = data.habits;
    if (habit)
      habit.reminder = { enabled: true, at: "custom", customTime: "19:00", nagAtEnd: false };
    data.settings = { morningBrief: true, eveningReport: true, clock: "12" };
  });
  await expectToFit(page);
});
