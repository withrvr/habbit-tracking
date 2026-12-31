import { expect, test } from "@playwright/test";
import { chip, drag, hold, layout, openDemo, pointer, row, section, toMiddle } from "./helpers.ts";

test("each page holds its own habits, and + adds a page, a section and a habit", async ({
  page,
}) => {
  await openDemo(page);
  const add = page.getByRole("button", { name: "Add a habit, section or page" });
  await add.click();
  await page.getByRole("button", { name: "New page" }).click();
  await page.getByLabel("Name").fill("Study");
  await page.getByRole("button", { name: "Add page" }).click();
  // The new page is shown, empty.
  await expect(page.getByRole("button", { name: /Study 0\/0/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByText("No habits on this page yet.")).toBeVisible();

  await add.click();
  await page.getByRole("button", { name: "New section on Study" }).click();
  await page.getByRole("button", { name: /Evening/ }).click();
  await page.getByRole("button", { name: "Add section" }).click();
  await add.click();
  await page.locator("dialog").getByRole("button", { name: "New habit" }).click();
  await page.getByLabel("Name").fill("Solve a problem");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect.poll(() => layout(page)).toEqual(["General: ", "Evening: Solve a problem"]);

  await chip(page, "Gym").click();
  await expect(row(page, "Strength")).toBeVisible();
  await expect(row(page, "Solve a problem")).toHaveCount(0);
});

test("a section can start at any habit, fold away, and show its own progress", async ({ page }) => {
  await openDemo(page);
  await hold(page, row(page, "Black coffee"));
  await page.getByRole("button", { name: "Start a new section here" }).click();
  await expect(
    page.getByText("“Black coffee” and the 1 below it will move into it."),
  ).toBeVisible();
  await page.getByLabel("Name").fill("After waking");
  await page.getByRole("button", { name: "Add section" }).click();
  const before = await layout(page);
  expect(before.slice(0, 2)).toEqual([
    "Morning: Wake",
    "After waking: Black coffee, Walk 30 minutes",
  ]);

  await row(page, "Black coffee").click();
  const head = page.locator(".section-toggle").filter({ hasText: /After waking\s*1\/2/ });
  await head.click();
  await expect(row(page, "Black coffee")).toHaveCount(0);
  await page.reload();
  await expect(head).toHaveAttribute("aria-expanded", "false");
  await head.click();
  await expect(row(page, "Black coffee")).toBeVisible();
});

test("a dragged habit belongs to the section it lands in, after a reload too", async ({ page }) => {
  await openDemo(page);
  await drag(page, row(page, "Wake"), row(page, "News & article"), "above");
  const after = [
    "Morning: Black coffee, Walk 30 minutes",
    "Before office: Vitamins, Wake, News  article",
  ];
  await expect
    .poll(async () => (await layout(page)).slice(0, 2).map((l) => l.replace("&", "")))
    .toEqual(after);
  // Dragging never ticks or opens the menu.
  await expect(row(page, "Wake")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.reload();
  await row(page, "Wake").waitFor();
  expect((await layout(page)).slice(0, 2).map((l) => l.replace("&", ""))).toEqual(after);
});

test("Stats follows a habit into the section it was dragged to", async ({ page }) => {
  await openDemo(page);
  /** Done and planned, of a section or a habit in it. */
  const points = async (name: string, section?: string) => {
    // Stats closes its rows when it is left, so Today has to be there first.
    await page.goto("./#/today");
    await page.locator(".habit-row").first().waitFor();
    await page.goto("./#/stats");
    const table = page.getByRole("region", { name: "Page by page" });
    for (const closed of section ? ["Daily", section] : ["Daily"])
      await table.getByRole("button", { name: closed, expanded: false }).click();
    const text = await table.getByRole("row").filter({ hasText: name }).innerText();
    return (/(\d+)\/(\d+)/.exec(text) ?? []).slice(1).map(Number);
  };
  const sum = (a: number[], b: number[], sign: 1 | -1) => a.map((n, i) => n + sign * (b[i] ?? 0));
  const wake = await points("Wake", "Morning");
  expect(wake[1]).toBeGreaterThan(0);
  const morning = await points("Morning");
  const office = await points("Before office");
  await page.goto("./#/today");
  await drag(page, row(page, "Wake"), row(page, "News & article"), "above");
  await expect(section(page, "Before office")).toContainText("0/3");
  expect(await points("Morning")).toEqual(sum(morning, wake, -1));
  expect(await points("Before office")).toEqual(sum(office, wake, 1));
  expect(await points("Wake", "Before office")).toEqual(wake);
});

test("a dragged section takes its habits along", async ({ page }) => {
  await openDemo(page);
  const head = section(page, "Before office");
  await drag(page, head, section(page, "Morning"), "above");
  await expect
    .poll(async () => (await layout(page)).map((l) => l.split(":")[0]))
    .toEqual(["Before office", "Morning", "Night"]);
  await expect(row(page, "Vitamins")).toBeVisible();
});

test("dragging to the edge of the screen scrolls the page", async ({ page }) => {
  await openDemo(page);
  await page.getByRole("button", { name: "All", exact: true }).click();
  const from = row(page, "Wake");
  await toMiddle(from);
  const box = await from.boundingBox();
  const height = page.viewportSize()?.height ?? 0;
  if (!box) throw new Error("not visible");
  const p = await pointer(page);
  const x = box.x + 80;
  await p.down({ x, y: box.y + 20 });
  await page.waitForTimeout(600);
  await p.move({ x, y: box.y + 60 });
  const start = await page.evaluate(() => window.scrollY);
  // Down to another page, that was out of view.
  const strength = row(page, "Strength");
  const top = async () => (await strength.boundingBox())?.y ?? Number.POSITIVE_INFINITY;
  expect(await top()).toBeGreaterThan(height);
  await p.move({ x, y: height - 12 });
  await expect.poll(top).toBeLessThan(height * 0.7);
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(start + 200);
  await p.move({ x, y: height / 2 });
  await p.move({ x, y: (await top()) + 5 });
  await page.waitForTimeout(60);
  await p.up();
  await expect.poll(() => layout(page)).toContain("Morning: Black coffee, Walk 30 minutes");
  // The only section of a page has no name on screen.
  expect(await layout(page)).toContain(": Wake, Strength, Stretching");
});

test("scrolling or a short press never opens the menu or moves a row", async ({ page }) => {
  await openDemo(page);
  const box = await row(page, "Walk 30 minutes").boundingBox();
  if (!box) throw new Error("not visible");
  const p = await pointer(page);
  await p.down({ x: box.x + 60, y: box.y + 20 });
  for (let i = 1; i <= 8; i++) await p.move({ x: box.x + 60, y: box.y + 20 - i * 12 });
  await page.waitForTimeout(600);
  await p.up();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(row(page, "Walk 30 minutes")).toHaveAttribute("aria-pressed", "false");
});

test("lifting the finger after a hold sends no click into the menu that opened", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "touch only");
  await openDemo(page);
  await page.evaluate(() =>
    document.addEventListener("click", () => document.body.setAttribute("data-clicked", ""), true),
  );
  await hold(page, row(page, "Wake"));
  await expect(page.getByRole("heading", { name: /Wake/ })).toBeVisible();
  await page.waitForTimeout(100);
  await expect(page.locator("body[data-clicked]")).toHaveCount(0);
});

test("a Mon-Wed-Fri habit rests on Tuesday, and its past percentage survives an edit", async ({
  page,
}) => {
  await openDemo(page);
  await chip(page, "Gym").click();
  await page.getByRole("button", { name: "Previous day" }).click(); // Tuesday
  const summary = page.getByRole("region", { name: "Progress" });
  await expect(page.getByRole("button", { name: /Showing Tue/ })).toBeVisible();
  const tuesday = await summary.innerText();
  await expect(row(page, "Strength")).toHaveCount(0);
  await page.getByRole("button", { name: /Not today/ }).click();
  await expect(row(page, "Strength")).toBeVisible();

  // An extra tick counts as a bonus, never in the percentage.
  await row(page, "Strength").click();
  await expect(summary).toContainText("+1 extra");
  await row(page, "Strength").click();
  await expect.poll(() => summary.innerText()).toBe(tuesday);

  // From today the habit is every day. Yesterday stays exactly as it was.
  await hold(page, row(page, "Strength"));
  await page.getByRole("button", { name: "Change days" }).click();
  await page.getByRole("button", { name: "Every day" }).click();
  await expect(page.getByRole("button", { name: "From today" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect.poll(() => summary.innerText()).toBe(tuesday);
  await page.getByRole("button", { name: "Back to today" }).click();
  await page.getByRole("button", { name: "Next day" }).click(); // Thursday
  await expect(row(page, "Strength")).toBeVisible();
});

test("deleting a section keeps its habits, or not, and Undo brings it back", async ({ page }) => {
  await openDemo(page);
  const night = section(page, "Night");
  await hold(page, night);
  await page.getByRole("button", { name: "Delete section…" }).click();
  await page.getByRole("button", { name: "Keep the habits" }).click();
  await expect(night).toHaveCount(0);
  await expect(row(page, "Sleep")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(night).toBeVisible();

  await hold(page, night);
  await page.getByRole("button", { name: "Delete section…" }).click();
  await page.getByRole("button", { name: "Delete them too" }).click();
  await expect(row(page, "Sleep")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Sleep")).toBeVisible();
  // Its ticks came back as well.
  await page.getByRole("button", { name: "Previous day" }).click();
  await page.reload();
  await expect(page.locator(".habit-row.is-done").first()).toBeVisible();
});

test("archive hides a habit from today, keeps the past, and restores it", async ({ page }) => {
  await openDemo(page);
  await hold(page, row(page, "Black coffee"));
  await page.getByRole("button", { name: "Archive" }).click();
  await expect(row(page, "Black coffee")).toHaveCount(0);
  await page.getByRole("button", { name: "Previous day" }).click();
  await expect(row(page, "Black coffee")).toBeVisible();

  await page.getByRole("link", { name: "Menu" }).click();
  await page.getByRole("button", { name: /Pages and archive/ }).click();
  await page.getByRole("button", { name: "Restore Black coffee" }).click();
  await page.getByRole("link", { name: "Today" }).click();
  await expect(row(page, "Black coffee")).toBeVisible();
});

test("duplicate and move to another page", async ({ page }) => {
  await openDemo(page);
  await hold(page, row(page, "Wake"));
  await page.getByRole("button", { name: "Duplicate" }).click();
  await expect(row(page, "Wake \\(copy\\)")).toBeVisible();
  await hold(page, row(page, "Wake \\(copy\\)"));
  await page.getByRole("button", { name: "Move to another section or page" }).click();
  await page
    .getByRole("region", { name: "Medicine" })
    .getByRole("button", { name: "Medicine" })
    .click();
  await expect(row(page, "Wake \\(copy\\)")).toHaveCount(0);
  await chip(page, "Medicine").click();
  await expect(row(page, "Wake \\(copy\\)")).toBeVisible();
});

test("Today opens on the first page, which is chosen by its order", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/pages");
  const medicine = page.getByRole("button", { name: /Medicine 2 habits/ });
  await drag(page, medicine, page.getByRole("button", { name: /Daily 7 habits/ }), "above");
  await expect(page.locator(".page-list .habit-name").first()).toHaveText("Medicine");
  await page.goto("./#/today");
  await page.reload();
  await expect(row(page, "Metformin")).toBeVisible();
});

test("a page can be renamed, archived and deleted with Undo", async ({ page }) => {
  await openDemo(page);
  const chips = page.getByRole("navigation", { name: "Pages" });
  await hold(page, chips.getByRole("button", { name: /Gym/ }));
  await page.getByRole("button", { name: /Edit name/ }).click();
  await page.getByLabel("Name").fill("व्यायाम");
  await page.getByRole("button", { name: "Save" }).click();
  const chip = chips.getByRole("button", { name: /व्यायाम/ });
  await hold(page, chip);
  await page.getByRole("button", { name: "Archive page" }).click();
  await expect(chip).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await hold(page, chip);
  await page.getByRole("button", { name: "Delete page…" }).click();
  await expect(page.getByText(/with 3 habits and \d+ ticks/)).toBeVisible();
  await page.getByRole("button", { name: "Delete page", exact: true }).click();
  await expect(chip).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(chip).toBeVisible();
});

test("a new habit takes the weekdays of its section", async ({ page }) => {
  await openDemo(page);
  await hold(page, section(page, "Before office"));
  await page.getByRole("button", { name: /Edit name/ }).click();
  await page.getByRole("button", { name: "Weekdays" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await hold(page, section(page, "Before office"));
  await page.getByRole("button", { name: "Add a habit here" }).click();
  await expect(page.getByRole("button", { name: "Weekdays" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByLabel("Name").fill("Pack lunch");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(row(page, "Pack lunch")).toBeVisible();
  await page.goto("./#/day/2026-12-12"); // a Saturday
  await expect(row(page, "Pack lunch")).toHaveCount(0);
});

test.describe("with a mouse and keyboard", () => {
  test.beforeEach(({ isMobile }) => test.skip(isMobile, "desktop input only"));

  test("right-click, the ⋯ button and the ⋮⋮ handle", async ({ page }) => {
    await openDemo(page);
    await row(page, "Wake").click({ button: "right" });
    await expect(page.getByRole("heading", { name: /Wake/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "More for Wake" }).click();
    await expect(page.getByRole("heading", { name: /Wake/ })).toBeVisible();
    await page.keyboard.press("Escape");
    const grip = page.locator('[data-sort-habit="wake"] .grip');
    const to = await row(page, "Walk 30 minutes").boundingBox();
    if (!to) throw new Error("not visible");
    await grip.hover();
    await page.mouse.down();
    await page.mouse.move(to.x, to.y + 20, { steps: 5 });
    await page.mouse.move(to.x, to.y + to.height - 2, { steps: 5 });
    await page.waitForTimeout(60);
    await page.mouse.up();
    await expect
      .poll(async () => (await layout(page))[0])
      .toBe("Morning: Black coffee, Walk 30 minutes, Wake");
  });

  test("Alt+↓ moves a habit across sections and keeps the focus on it", async ({ page }) => {
    await openDemo(page);
    await row(page, "Walk 30 minutes").focus();
    await page.keyboard.press("Alt+ArrowDown");
    await expect
      .poll(async () =>
        (await layout(page))[1]?.startsWith("Before office: Walk 30 minutes, Vitamins"),
      )
      .toBe(true);
    await expect(row(page, "Walk 30 minutes")).toBeFocused();
    await page.keyboard.press("Alt+ArrowUp");
    await expect
      .poll(async () => (await layout(page))[0])
      .toBe("Morning: Wake, Black coffee, Walk 30 minutes");

    const said = page.locator('[aria-live="polite"].visually-hidden');
    await row(page, "Wake").focus();
    await page.keyboard.press("Alt+ArrowUp");
    await expect(said).toHaveText("Wake cannot move further");
    // Into a folded section: the keyboard goes to its header.
    await section(page, "Before office").click();
    await row(page, "Walk 30 minutes").focus();
    await page.keyboard.press("Alt+ArrowDown");
    await expect(section(page, "Before office")).toBeFocused();
  });

  test("closing a menu gives the focus back", async ({ page }) => {
    await openDemo(page);
    const more = page.getByRole("button", { name: "More for Wake" });
    await more.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("dialog[open]")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(more).toBeFocused();
  });
});

test("a section that only rests today comes out while a habit is dragged", async ({ page }) => {
  await openDemo(page, (data) => {
    const office = data.habits.filter((h) => h.sectionId === "office");
    for (const h of office) h.plan = h.plan.map((v) => ({ ...v, days: [0] })); // Mondays
  });
  await expect(section(page, "Before office")).toHaveCount(0);
  const wake = row(page, "Wake");
  await toMiddle(wake);
  const box = await wake.boundingBox();
  if (!box) throw new Error("not visible");
  const p = await pointer(page);
  await p.down({ x: box.x + 60, y: box.y + 20 });
  await page.waitForTimeout(600);
  await p.move({ x: box.x + 60, y: box.y + 60 });
  const empty = page.getByRole("button", { name: "Nothing planned today." });
  await expect(empty).toBeVisible();
  const to = await empty.boundingBox();
  if (!to) throw new Error("not visible");
  await p.move({ x: to.x + 60, y: to.y + 4 });
  await page.waitForTimeout(60);
  await p.up();
  await expect(section(page, "Before office")).toBeVisible();
  expect(await layout(page)).toContain("Before office: Wake");
});

for (const height of [700, 1600]) {
  test(`a row stays under the finger when places to drop appear above it, screen ${height} high`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 400, height });
    await openDemo(page, (data) => {
      const morning = data.habits.filter((h) => h.sectionId === "morning");
      for (const h of morning) h.plan = h.plan.map((v) => ({ ...v, days: [0] }));
    });
    const sleep = row(page, "Sleep");
    await sleep.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const box = await sleep.boundingBox();
    if (!box) throw new Error("not visible");
    const before = await layout(page);
    const p = await pointer(page);
    await p.down({ x: box.x + 60, y: box.y + 20 });
    await page.waitForTimeout(600);
    await p.move({ x: box.x + 60, y: box.y + 32 });
    await expect(section(page, "Morning")).toHaveCount(1);
    await page.waitForTimeout(60);
    const now = await page.locator(".habit-list .is-lifted").first().boundingBox();
    expect(Math.abs((now?.y ?? 0) - box.y)).toBeLessThan(3);
    await p.up();
    await expect(section(page, "Morning")).toHaveCount(0);
    expect(await layout(page)).toEqual(before);
  });
}

test("a second finger does not disturb a drag", async ({ page }) => {
  await openDemo(page);
  const box = await row(page, "Wake").boundingBox();
  if (!box) throw new Error("not visible");
  const p = await pointer(page);
  await p.down({ x: box.x + 60, y: box.y + 20 });
  await page.waitForTimeout(600);
  await p.move({ x: box.x + 60, y: box.y + 80 });
  await expect(page.locator("html.is-sorting")).toHaveCount(1);
  // DevTools cannot lift one finger of two, so this tap on a page is made by hand.
  const finger = { pointerId: 99, pointerType: "touch", isPrimary: false, bubbles: true };
  const gym = chip(page, "Gym");
  await gym.dispatchEvent("pointerdown", finger);
  await gym.dispatchEvent("pointerup", finger);
  await expect(page.locator("html.is-sorting")).toHaveCount(1);
  await p.up();
  await expect(page.locator("html.is-sorting")).toHaveCount(0);
});

test("a tall section shows where it goes as soon as it moves", async ({ page }) => {
  await openDemo(page);
  const head = section(page, "Morning");
  await toMiddle(head);
  const box = await head.boundingBox();
  if (!box) throw new Error("not visible");
  const p = await pointer(page);
  await p.down({ x: box.x + 60, y: box.y + 20 });
  await page.waitForTimeout(600);
  await p.move({ x: box.x + 60, y: box.y + 110 });
  await expect(page.locator(".drop-line")).toBeVisible();
  await p.up();
  expect((await layout(page))[0]).toBe("Morning: Wake, Black coffee, Walk 30 minutes");
});

test("no page's Not today takes a drop in the All view", async ({ page }) => {
  await openDemo(page, (data) => {
    const read = data.habits.find((h) => h.id === "read");
    if (read) read.plan = read.plan.map((v) => ({ ...v, days: [0] }));
  });
  await page.getByRole("button", { name: "All", exact: true }).click();
  const second = section(page, "Not today").nth(1);
  const before = await layout(page);
  await drag(page, row(page, "Sleep"), second, "below");
  expect(await layout(page)).toEqual(before);
});

test("a rest day keeps its look after the habits are archived", async ({ page }) => {
  await openDemo(page, (data) => {
    for (const h of data.habits.filter((h) => h.sectionId === "office")) {
      h.plan = h.plan.map((v) => ({ ...v, days: [0] }));
      h.archivedAt = "2026-12-09";
    }
  });
  await page.goto("./#/day/2026-12-08");
  await expect(section(page, "Not today")).toBeVisible();
  await expect(section(page, "Before office")).toHaveCount(0);
  await expect(page.getByText("Tap to add a habit")).toHaveCount(0);
});

test("Escape cancels a drag", async ({ page, isMobile }) => {
  test.skip(isMobile, "needs a keyboard");
  await openDemo(page);
  const before = await layout(page);
  const box = await row(page, "Wake").boundingBox();
  if (!box) throw new Error("not visible");
  await page.mouse.move(box.x + 60, box.y + 20);
  await page.mouse.down();
  await page.waitForTimeout(600);
  await page.mouse.move(box.x + 60, box.y + 200, { steps: 5 });
  await expect(page.locator(".drop-line")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".drop-line")).toHaveCount(0);
  await page.mouse.up();
  expect(await layout(page)).toEqual(before);
});

test.describe("an archived page, seen on a day when it was in use", () => {
  test.beforeEach(async ({ page }) => {
    await openDemo(page);
    await hold(page, chip(page, "Gym"));
    await page.getByRole("button", { name: "Archive page" }).click();
    await page.getByRole("button", { name: "Previous day" }).click();
    await page.getByRole("button", { name: "All", exact: true }).click();
  });

  test("takes nothing in: no drop, no new habit, only its own menu", async ({ page }) => {
    const gym = page.getByRole("region", { name: "Gym" });
    await expect(gym.locator(".habit-row").first()).toBeVisible();
    await expect(gym.getByRole("button", { name: "New habit" })).toHaveCount(0);
    await drag(page, row(page, "Vitamins"), gym.locator(".habit-row").first(), "above");
    await expect(gym.locator(".habit-row", { hasText: "Vitamins" })).toHaveCount(0);
    await hold(page, gym.locator(".habit-row").first());
    await expect(page.getByRole("button", { name: "Restore page" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Duplicate" })).toHaveCount(0);
  });

  test("gives nothing away: its rows cannot be dragged out", async ({ page }) => {
    const gym = page.getByRole("region", { name: "Gym" });
    const before = await layout(page);
    const rows = await gym.locator(".habit-name").allTextContents();
    await drag(page, gym.locator(".habit-row").last(), row(page, "Metformin"), "below");
    // It stays put and offers the page's menu, like any hold there.
    await expect(page.getByRole("button", { name: "Restore page" })).toBeVisible();
    await page.keyboard.press("Escape");
    expect(await layout(page)).toEqual(before);
    await gym.locator(".habit-row").first().press("Alt+ArrowDown");
    expect(await gym.locator(".habit-name").allTextContents()).toEqual(rows);
  });

  test("restores only what was archived with it", async ({ page }) => {
    await page.goto("./#/pages");
    await page.getByRole("button", { name: "Restore the Gym page" }).click();
    await page.goto("./#/day/2026-12-07"); // a Monday
    await chip(page, "Gym").click();
    await hold(page, row(page, "Strength"));
    await page.getByRole("button", { name: "Archive" }).click();
    const gym = chip(page, "Gym");
    await hold(page, gym);
    await page.getByRole("button", { name: "Archive page" }).click();
    await page.goto("./#/pages");
    await page.getByRole("button", { name: "Restore the Gym page" }).click();
    await expect(page.getByRole("button", { name: "Restore Strength" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Restore Stretching" })).toHaveCount(0);
  });
});

test("an archived habit offers Restore, and archiving a ticked one leaves no extra", async ({
  page,
}) => {
  await openDemo(page);
  const summary = page.getByRole("region", { name: "Progress" });
  await row(page, "Wake").click();
  await expect(summary).toContainText("1 of 9");
  await hold(page, row(page, "Wake"));
  await page.getByRole("button", { name: "Archive" }).click();
  await expect(summary).toContainText("0 of 8");
  await expect(summary).not.toContainText("extra");
  await page.getByRole("button", { name: "Previous day" }).click();
  await hold(page, row(page, "Wake"));
  await expect(page.getByRole("button", { name: "Archive", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Restore from the archive" }).click();
  await page.getByRole("button", { name: "Back to today" }).click();
  await expect(summary).toContainText("1 of 9");
});

test("a drag sideways moves nothing else and stays on the day", async ({ page, isMobile }) => {
  test.skip(!isMobile, "swipes are for touch");
  await openDemo(page);
  const box = await row(page, "Wake").boundingBox();
  if (!box) throw new Error("not visible");
  const p = await pointer(page);
  const start = { x: box.x + 220, y: box.y + 20 };
  await p.down(start);
  await page.waitForTimeout(600);
  for (let i = 1; i <= 8; i++) await p.move({ x: start.x - i * 20, y: start.y + i * 8 });
  await p.up();
  await expect(page).toHaveURL(/habbit-tracking\/$|#\/today$/);
  await expect(page.getByRole("button", { name: /Showing Wed, 9 Dec/ })).toBeVisible();
});

test("a tiny drag puts the row back where it was", async ({ page }) => {
  await openDemo(page);
  const before = await layout(page);
  const box = await row(page, "Vitamins").boundingBox();
  if (!box) throw new Error("not visible");
  const p = await pointer(page);
  await p.down({ x: box.x + 60, y: box.y + 25 });
  await page.waitForTimeout(600);
  await p.move({ x: box.x + 60, y: box.y + 31 });
  await p.move({ x: box.x + 60, y: box.y + 37 });
  await page.waitForTimeout(60);
  await p.up();
  await expect(page.locator(".drag-copy")).toHaveCount(0);
  expect(await layout(page)).toEqual(before);
});

test("Undo stays for both of two habits with the same name", async ({ page }) => {
  await openDemo(page);
  for (let i = 0; i < 2; i++) {
    await hold(page, row(page, "Wake"));
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel("Name").fill(`Protein`);
    await page.getByRole("button", { name: "Save" }).click();
    if (i === 0) {
      await hold(page, row(page, "Vitamins"));
      await page.getByRole("button", { name: "Edit" }).click();
      await page.getByLabel("Name").fill("Wake");
      await page.getByRole("button", { name: "Save" }).click();
    }
  }
  for (let i = 0; i < 2; i++) {
    await hold(page, row(page, "Protein").first());
    await page.getByRole("button", { name: "Delete…" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
  }
  await expect(row(page, "Protein")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).first().click();
  await page.getByRole("button", { name: "Undo" }).first().click();
  await expect(row(page, "Protein")).toHaveCount(2);
});

test("a section that only rests that day leaves no empty column", async ({ page }) => {
  // The first section of the page has nothing to do on this Wednesday.
  await openDemo(page, (data) => {
    for (const h of data.habits)
      if (h.sectionId === "morning") h.plan = h.plan.map((v) => ({ ...v, days: [6] }));
  });
  await expect(section(page, "Morning")).toHaveCount(0);
  const first = await section(page, "Before office").boundingBox();
  const next = await page.getByRole("region", { name: "Next" }).boundingBox();
  expect(first?.x).toBe(next?.x);
});
