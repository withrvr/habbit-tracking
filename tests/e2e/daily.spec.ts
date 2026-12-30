import { expect, type Locator, type Page, test } from "@playwright/test";
import { chip, drag, layout, NOW, openDemo, pointer, row, section } from "./helpers.ts";

/** Small things that get in the way when the app is used every day. */

const scrollTop = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

test("a screen opens at its top, and Back returns to the place", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/stats");
  await page.getByRole("region", { name: "Week by week" }).waitFor();
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.getByRole("link", { name: "Today" }).click();
  await expect(page.locator(".habit-row").first()).toBeInViewport();
  expect(await scrollTop(page)).toBe(0);
  await page.goBack();
  await expect.poll(() => scrollTop(page)).toBe(600);
});

test("another day keeps the place on the screen", async ({ page }) => {
  await openDemo(page);
  await page.evaluate(() => window.scrollTo(0, 40));
  await page.evaluate(() => (location.hash = "#/day/2026-12-08"));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("8 Dec");
  expect(await scrollTop(page)).toBe(40);
});

test("the days of an archived page can still be looked at", async ({ page }) => {
  await openDemo(page, (data) => {
    for (const p of data.pages) if (p.id !== "daily") p.archivedAt = "2026-12-09";
    for (const h of data.habits) if (h.pageId !== "daily") h.archivedAt = "2026-12-09";
  });
  await expect(chip(page, "All")).toHaveCount(0);
  await page.goto("./#/day/2026-12-08");
  await chip(page, "All").click();
  await expect(row(page, "Metformin")).toBeVisible();

  // With one page left there are no chips to choose from; Pages has them all.
  await page.goto("./#/today");
  await expect(page.getByRole("navigation", { name: "Pages" })).toHaveCount(0);
  await page.goto("./#/pages");
  await page.getByRole("button", { name: /Daily/ }).click();
  await page.getByRole("button", { name: "Archive page" }).click();
  await page.goto("./#/today");
  await expect(page.getByRole("button", { name: /Add my first habit/ })).toBeVisible();
  await page.getByRole("button", { name: "Previous day" }).click();
  await expect(row(page, "Metformin")).toBeVisible();
  await expect(row(page, "Wake")).toBeVisible();
  await page.goto("./#/week");
  await expect(page.getByRole("rowheader", { name: /Metformin/ })).toBeVisible();
});

test("many celebrations at once leave the list free", async ({ page }) => {
  const ids = ["wake", "coffee", "walk"];
  await openDemo(page, (data) => {
    for (const h of data.habits) if (ids.includes(h.id)) h.startDate = "2026-12-07";
    data.entries = data.entries.filter((e) => !ids.includes(e.habitId));
    for (const habitId of ids)
      for (const date of ["2026-12-07", "2026-12-08"])
        data.entries.push({
          habitId,
          date,
          count: 1,
          skipped: false,
          doneAt: [null],
          updatedAt: `${date}T08:00:00.000Z`,
        });
  });
  for (const name of ["Wake", "Black coffee", "Walk 30 minutes"]) {
    await row(page, name).click();
    await expect(page.locator(".toast-party")).toContainText(name);
  }
  await expect(page.locator(".toast-party")).toHaveCount(1);
});

test("Add another starts at the top, with the name to type", async ({ page }) => {
  await openDemo(page);
  await page.getByRole("button", { name: "New habit" }).click();
  const name = page.getByRole("dialog").getByLabel("Name");
  await name.fill("Yoga");
  await page.getByText("More: times a day, goal, points").click();
  await page.getByRole("button", { name: "Add another" }).click();
  await expect(name).toHaveValue("");
  await expect(name).toBeFocused();
  await expect(page.getByRole("heading", { name: "New habit" })).toBeInViewport({ ratio: 1 });
  // What was added is said where it can be seen. The place for messages below stays, empty: a
  // screen reader hears only what is added to one that is there already.
  await expect(page.locator(".toasts:empty")).toHaveCount(1);
  await expect(page.getByRole("dialog").getByText("Added “Yoga”.")).toBeInViewport();
});

test("letting go of selected text outside a sheet keeps it open", async ({ page, isMobile }) => {
  test.skip(isMobile, "text is selected with the mouse");
  await openDemo(page);
  await page.getByRole("button", { name: "New habit" }).click();
  const name = page.getByRole("dialog").getByLabel("Name");
  await name.fill("Read ten pages");
  const box = await name.boundingBox();
  if (!box) throw new Error("not visible");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(20, box.y + 10, { steps: 5 });
  await page.mouse.up();
  await expect(name).toHaveValue("Read ten pages");
  // A click beside it still closes it.
  await page.mouse.click(20, 20);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the chip of the page on screen is in view", async ({ page }) => {
  await openDemo(page, (data) => {
    const [first] = data.pages;
    if (!first) return;
    for (let i = 0; i < 9; i++)
      data.pages.push({ ...first, id: `extra${i}`, name: `Extra page ${i}`, order: 10 + i });
  });
  await chip(page, "Extra page 8").click();
  await page.goto("./#/menu");
  await page.goto("./#/today");
  await expect(chip(page, "Extra page 8")).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "Extra page 8")).toBeInViewport({ ratio: 1 });
});

test("a long link in an open to-do does not widen the screen", async ({ page }) => {
  await openDemo(page, (data) => {
    data.todos = data.todos.filter((t) => t.date >= "2026-12-09");
    const [todo] = data.todos;
    if (!todo) throw new Error("the demo has no to-do");
    const text = `https://example.com/${"a".repeat(170)}`;
    data.todos.push({ ...todo, id: "link", date: "2026-12-08", done: false, text });
  });
  await expect(page.getByText(/is still open from/)).toBeVisible();
  const [wide, screen] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(wide).toBe(screen);
});

test("a sheet goes with what was deleted in another tab, for good", async ({ page, context }) => {
  await openDemo(page);
  const other = await context.newPage();
  await other.clock.setFixedTime(NOW);
  await other.goto("./");
  await row(page, "Wake").click({ button: "right" });
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await row(other, "Wake").click({ button: "right" });
  await other.getByRole("button", { name: "Delete…" }).click();
  await other.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await other.getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Wake")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a swipe over the summary changes the day, over the chips it does not", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "a swipe needs a finger");
  await openDemo(page);
  const title = page.getByRole("heading", { level: 1 });
  const swipe = async (over: Locator) => {
    const box = await over.boundingBox();
    if (!box) throw new Error("not visible");
    const finger = await pointer(page);
    const y = box.y + box.height / 2;
    await finger.down({ x: 100, y });
    for (const x of [120, 160, 220, 280]) {
      await page.waitForTimeout(30);
      await finger.move({ x, y });
    }
    await finger.up();
  };
  // Pushing the chips past their start must not make the browser go back either.
  for (let i = 0; i < 5; i++) await swipe(page.getByRole("navigation", { name: "Pages" }));
  await expect(title).toContainText("9 Dec");
  await swipe(page.getByRole("region", { name: "Progress" }));
  await expect(title).toContainText("8 Dec");
});

test("a section can be dragged onto another page", async ({ page }) => {
  await openDemo(page);
  await chip(page, "All").click();
  await drag(page, section(page, "Night"), row(page, "Strength"), "above");
  await chip(page, "Gym").click();
  await expect
    .poll(() => layout(page))
    .toEqual([expect.stringMatching(/^Night: .*Sleep/), expect.stringMatching(/^General: /)]);
  await page.reload();
  await chip(page, "Gym").click();
  await expect(row(page, "Sleep")).toBeVisible();
});

test("one of two doses is seen to count in the end-of-day report", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/report/eod");
  const line = page.getByRole("listitem").filter({ hasText: "Metformin" });
  await line.getByRole("button", { name: "Done" }).click();
  await expect(line).toContainText("1 of 2");
  await line.getByRole("button", { name: "Done" }).click();
  await expect(line.getByRole("button", { name: "Done" })).toHaveCount(0);
});

test("the week fits a narrow phone, with names and the totals of sections", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "a phone's width");
  await page.setViewportSize({ width: 360, height: 780 });
  await openDemo(page);
  await page.goto("./#/week");
  await expect(page.locator(".grid-section").first()).toContainText(/\d+\/\d+/);
  const name = page.locator(".grid-habit .habit-name").filter({ hasText: "Vitamins" });
  // One line: the word is not cut in two.
  expect((await name.boundingBox())?.height).toBeLessThan(24);
  const [wide, seen] = await page
    .locator(".grid-scroll")
    .evaluate((el) => [el.scrollWidth, el.clientWidth]);
  expect(wide).toBeLessThanOrEqual(seen ?? 0);
});
