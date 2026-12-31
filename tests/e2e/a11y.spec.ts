import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { openAt, openDemo, row } from "./helpers.ts";

/** What axe finds, short enough to read in a failed test. */
async function problems(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id}: ${n.target.join(" ")} ${n.any[0]?.message ?? ""}`),
  );
}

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

/** What opens over a screen: where, how, and what it is called. */
const SHEETS: [string, (page: Page) => Promise<void>][] = [
  ["today", (page) => row(page, "Wake").click({ button: "right" })],
  ["today", (page) => page.getByRole("button", { name: /^Choose a date/ }).click()],
  ["today", (page) => page.getByRole("button", { name: "Add a habit, section or page" }).click()],
  ["today", (page) => page.getByRole("button", { name: "Note", exact: true }).click()],
  ["week", (page) => page.locator(".cell button").first().click({ button: "right" })],
  ["stats", (page) => page.getByRole("button", { name: /^Range: Last/ }).click()],
  ["stats", (page) => page.getByRole("button", { name: /^Filter/ }).click()],
  ["templates", (page) => page.locator(".template-item").first().click()],
  [
    "new",
    async (page) => {
      await page.getByRole("button", { name: "Range", exact: true }).click();
      await page.getByText("More: times a day, goal, points").click();
      await page.getByRole("switch", { name: /^Remind me/ }).click();
    },
  ],
];

/** What is smaller than a finger, in `scope`. */
const tooSmall = (page: Page, scope: string) =>
  page.evaluate(
    (scope) =>
      [
        ...document.querySelectorAll<HTMLElement>(
          `:is(${scope}) :is(button, a, input, select, summary)`,
        ),
      ]
        // Hidden inputs, and a link inside a sentence.
        .filter((el) => !el.closest(".visually-hidden, p") && el.checkVisibility())
        .filter((el) => {
          const target = el.closest("label") ?? el;
          target.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
          const box = target.getBoundingClientRect();
          const x = box.x + box.width / 2;
          const y = box.y + box.height / 2;
          const hits = (dx: number, dy: number) =>
            target.contains(document.elementFromPoint(x + dx, y + dy));
          // Days that stand side by side share the width of the screen.
          const across = !!el.closest(".grid, .cal, .weekdays, .week-days, .month-days");
          const tall = box.height >= 44 || (hits(0, -21) && hits(0, 21));
          const wide = box.width >= 44 || (hits(-21, 0) && hits(21, 0)) || across;
          return !tall || !wide;
        })
        .map((el) => `${el.className} ${el.textContent}`),
    scope,
  );

for (const width of [320, 412])
  test(`everything to press is large enough for a finger, ${width} wide`, async ({ page }, {
    project,
  }) => {
    test.skip(project.name !== "android", "A mouse needs less.");
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 800 });
    await openDemo(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const hash of SCREENS) {
      await page.goto(`./#/${hash}`);
      await page.locator("main h1, main .day-head").first().waitFor();
      expect.soft(await tooSmall(page, "body"), hash).toEqual([]);
    }
    for (const [i, sheet] of SHEETS.entries()) {
      await openSheet(page, sheet);
      expect.soft(await tooSmall(page, "dialog"), `sheet ${i}`).toEqual([]);
    }
  });

for (const theme of ["light", "dark"] as const)
  test(`the first page passes the accessibility checks, ${theme}`, async ({ page }, {
    project,
  }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await openAt(page);
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    // Empty, half full and full: the words stand on another colour each time.
    const day = page.getByRole("group", { name: "An example day to try" });
    expect(await problems(page)).toEqual([]);
    for (const name of ["Walk", "Read", "Sleep"]) await day.getByRole("button", { name }).click();
    await expect(day).toContainText("4 of 4 done");
    expect(await problems(page)).toEqual([]);
    if (project.name === "android") expect(await tooSmall(page, "main")).toEqual([]);
  });

async function openSheet(page: Page, [hash, open]: (typeof SHEETS)[number]) {
  // Leaving the screen closes the sheet before; the app has to have seen the menu for that.
  await page.goto("./#/menu");
  await page.getByRole("heading", { level: 1, name: "Menu" }).waitFor();
  await page.goto(`./#/${hash}`);
  await open(page);
  await expect(page.getByRole("dialog")).toBeVisible();
}

test("Windows high contrast shows ticks, switches and what is chosen", async ({ page }) => {
  await openDemo(page);
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  const look = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => {
        const { backgroundColor, backgroundImage, borderTopWidth, color } = getComputedStyle(el);
        return { fill: `${backgroundColor} ${backgroundImage}`, borderTopWidth, color };
      });
  await row(page, "Wake").click();
  const tick = (state: string) => look(`.habit-row${state} .tick`);
  expect((await tick(":not(.is-done)")).borderTopWidth).toBe("2px");
  expect((await tick(".is-done")).fill).not.toBe((await tick(":not(.is-done)")).fill);
  for (const chosen of [".chip.is-on", ".tabbar a.is-on"])
    expect(await look(chosen), chosen).not.toEqual(
      await look(chosen.replace(".is-on", ":not(.is-on)")),
    );
  await page.goto("./#/settings");
  expect(await look(".segmented .is-on")).not.toEqual(await look(".segmented :not(.is-on)"));
  // A white knob on white is no knob.
  for (const [scheme, theme] of [
    ["dark", "dark"],
    ["dark", "light"],
    ["light", "light"],
  ] as const) {
    await page.emulateMedia({ forcedColors: "active", colorScheme: scheme });
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    for (const s of ["checked", "not(:checked)"]) {
      const { fill } = await look(`[role=switch]:${s}`);
      const [area, knob] = fill.match(/rgba?\([^)]*\)/g) ?? [];
      expect(knob, `${scheme}, ${s}`).toBeTruthy();
      expect(knob, `${scheme}, ${s}`).not.toBe(area);
    }
  }
  const [on, off] = ["checked", "not(:checked)"].map((s) => `[role=switch]:${s}`);
  expect(await look(on ?? "")).not.toEqual(await look(off ?? ""));
  const colours = await page
    .locator(".swatch")
    .evaluateAll(
      (list) => new Set(list.map((el) => getComputedStyle(el, "::before").backgroundColor)).size,
    );
  expect(colours).toBeGreaterThan(5);
  await page.goto("./#/stats");
  const keys = page.locator(".legend").first().locator(".key");
  await keys.first().waitFor();
  const marks = await keys.evaluateAll((all) => all.map((el) => getComputedStyle(el).background));
  expect(marks.length).toBeGreaterThan(1);
  expect(new Set(marks).size).toBe(marks.length);
});

for (const [name, settings] of Object.entries({
  light: { theme: "light" },
  dark: { theme: "dark" },
  "own colours": {
    theme: "light",
    lightAccent: "#1e3a8a",
    lightBackground: "#fdf6e3",
    habitColors: true,
  },
} as const))
  test(`every screen passes the accessibility checks, ${name}`, async ({ page }) => {
    test.setTimeout(90_000);
    await openDemo(page, (data) => {
      Object.assign(data, { settings });
    });
    // A sheet that is still sliding in has no colours to judge.
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const hash of SCREENS) {
      await page.goto(`./#/${hash}`);
      await page.locator("main h1, main .day-head").first().waitFor();
      expect.soft(await problems(page), hash).toEqual([]);
    }
    for (const [i, sheet] of SHEETS.entries()) {
      await openSheet(page, sheet);
      expect.soft(await problems(page), `sheet ${i}`).toEqual([]);
      await page.keyboard.press("Escape");
    }
  });
