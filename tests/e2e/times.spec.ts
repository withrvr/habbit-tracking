import { expect, type Page, test } from "@playwright/test";
import { chip, hold, NOW, openDemo, row, section } from "./helpers.ts";

const facts = (page: Page, name: string) => row(page, name).locator(".habit-facts");
const tick = async (page: Page, name: string) => row(page, name).locator(".tick");
/** Its time, at the right of the row. */
const when = (page: Page, name: string) => row(page, name).locator(".habit-time");
const next = (page: Page) => page.getByRole("region", { name: "Next" });
/** "Now", "Late" or "Next", over the habit that comes first. */
const word = (page: Page) => next(page).getByRole("heading");
const show = (page: Page, name: string) =>
  next(page).getByRole("button", { name: new RegExp(`^Show ${name}`) });

test("Metformin twice a day is half done after one tick", async ({ page }) => {
  await openDemo(page);
  await chip(page, "Medicine").click();
  const summary = page.getByRole("region", { name: "Progress" });
  const metformin = row(page, "Metformin");
  await expect(when(page, "Metformin")).toHaveText("08:00, 20:00, late");
  await expect(facts(page, "Metformin")).toHaveText("0 of 2 today");
  await metformin.click();
  await expect(await tick(page, "Metformin")).toHaveText("1/2");
  await expect(when(page, "Metformin")).toHaveText("08:00, 20:00");
  await expect(facts(page, "Metformin")).toHaveText("1 of 2 today");
  await expect(summary).toContainText("0 of 9 done");
  await expect(summary).toContainText("6%"); // half of one habit in nine
  await expect(metformin).toHaveAttribute("aria-pressed", "false");
  await metformin.click();
  await expect(metformin).toHaveAttribute("aria-pressed", "true");
  await expect(summary).toContainText("1 of 9 done");
  // One tap more clears both doses, and Undo brings them back.
  await metformin.click();
  await expect(metformin).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(metformin).toHaveAttribute("aria-pressed", "true");
});

test("two tabs that tick at the same moment lose no dose", async ({ page, context }) => {
  // This tab does not hear of the other one, as when it was asleep.
  await page.addInitScript(() => {
    BroadcastChannel.prototype.postMessage = () => {};
  });
  await openDemo(page);
  const other = await context.newPage();
  await other.clock.setFixedTime(NOW);
  await other.goto("./");
  for (const tab of [page, other]) await chip(tab, "Medicine").click();
  await row(page, "Metformin").click();
  await expect(await tick(page, "Metformin")).toHaveText("1/2");
  await expect(facts(other, "Metformin")).toContainText("0 of 2 today");
  await row(other, "Metformin").click();
  await expect(row(other, "Metformin")).toHaveAttribute("aria-pressed", "true");
});

test("Gym 18:00–20:00 is due at 18:30 and overdue at 20:01, wherever you are", async ({ page }) => {
  await openDemo(page, (data) => {
    const wake = data.habits.find((h) => h.id === "wake");
    if (wake) wake.plan = wake.plan.map((v) => ({ ...v, time: { kind: "anytime" } }));
    data.habits = data.habits.filter((h) => h.id !== "metformin");
  });
  await expect(word(page)).toHaveText("Now");
  await show(page, "Strength").click();
  await expect(row(page, "Strength")).toBeFocused();
  await expect(row(page, "Strength")).toHaveAccessibleName(/18:00–20:00, now/);
  // The clock moves on while the app stays open.
  await page.clock.runFor("01:31:30");
  await expect(when(page, "Strength")).toHaveText("18:00–20:00, late");
  await expect(word(page)).toHaveText("Late");
  await row(page, "Strength").click();
  // Nothing waits: the next one is still to come.
  await expect(word(page)).toHaveText("Next");
  await expect(show(page, "Strength")).toHaveCount(0);
  await expect(when(page, "Strength")).toHaveText("18:00–20:00");
});

test("what is next opens a folded section on another page", async ({ page }) => {
  await openDemo(page, (data) => {
    const s = data.sections.find((x) => x.id === "office");
    if (s) s.collapsed = true;
    const v = data.habits.find((h) => h.id === "vitamins");
    if (v) v.plan = v.plan.map((p) => ({ ...p, time: { kind: "at", time: "18:30" } }));
    data.habits = data.habits.filter((h) => h.id !== "strength");
  });
  await chip(page, "Medicine").click();
  await show(page, "Vitamins").click();
  await expect(row(page, "Vitamins")).toBeFocused();
});

test("a new habit with a time range, doses, a weekly goal and points", async ({ page }) => {
  await openDemo(page);
  await page.getByRole("button", { name: "Add a habit, section or page" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "New habit" }).click();
  await sheet.getByLabel("Name").fill("Eye drops");
  await sheet.getByRole("button", { name: "Range", exact: true }).click();
  await sheet.getByLabel("From", { exact: true }).fill("22:30");
  await sheet.getByLabel("To", { exact: true }).fill("00:30");
  await expect(sheet.getByText("Ends the next day.")).toBeVisible();
  await sheet.getByText("More: times a day, goal, points").click();
  await sheet.getByRole("button", { name: "Weekly" }).click();
  await sheet.getByRole("button", { name: "More: Goal" }).click();
  await expect(sheet.getByText("days a week")).toBeVisible();
  await sheet.getByRole("button", { name: "More: Points" }).click();
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(when(page, "Eye drops")).toHaveText("22:30–00:30");
  await expect(facts(page, "Eye drops")).toHaveText("0 of 3 this week");

  // Edited: three doses, each at its own time.
  await hold(page, row(page, "Eye drops"));
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await sheet.getByRole("button", { name: "More: Times a day" }).click();
  await sheet.getByRole("button", { name: "More: Times a day" }).click();
  await sheet.getByLabel("A time for each").check();
  await sheet.getByLabel("2.").fill("15:15");
  await sheet.getByRole("button", { name: "Daily" }).click();
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(when(page, "Eye drops")).toHaveText("08:00, 15:15, 20:00, late");
  await expect(facts(page, "Eye drops")).toHaveText("0 of 3 today");
});

test("a section's time shows in its header and goes to new habits", async ({ page }) => {
  await openDemo(page);
  await hold(page, section(page, "Night"));
  await page.getByRole("button", { name: "Edit name, emoji, days and time" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Part", exact: true }).click();
  await sheet.getByRole("button", { name: /Night/ }).click();
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(section(page, "Night")).toContainText("🌙 Night");
  await hold(page, section(page, "Night"));
  await page.getByRole("button", { name: "Add a habit here" }).click();
  await sheet.getByLabel("Name").fill("Floss");
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(when(page, "Floss")).toHaveText("🌙 Night");

  // Deleting the part keeps its hours, and Undo brings it back.
  await page.goto("./#/parts");
  await page.getByRole("button", { name: "Delete Night" }).click();
  await page.goto("./#/today");
  await expect(when(page, "Floss")).toHaveText("21:00–00:00");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(when(page, "Floss")).toHaveText("🌙 Night");
});

test("streaks grow, celebrate and show in the grid", async ({ page }) => {
  await openDemo(page, (data) => {
    data.entries = data.entries.filter((e) => e.habitId !== "walk");
    for (const date of ["2026-12-07", "2026-12-08"])
      data.entries.push({
        habitId: "walk",
        date,
        count: 1,
        skipped: false,
        doneAt: [null],
        updatedAt: "",
      });
  });
  const walk = row(page, "Walk 30 minutes");
  // Half past six in the evening and not done: the streak is at risk.
  await expect(walk).toHaveAccessibleName(/streak 2 days, ends today if not done/);
  await walk.click();
  await expect(page.getByText("🚶 Walk 30 minutes: 3 days in a row!")).toBeVisible();
  await expect(walk).toHaveAccessibleName(/streak 3 days$/);
  await page.goto("./#/week");
  await expect(
    page.locator("tr", { hasText: "Walk 30 minutes" }).locator("td").last(),
  ).toContainText("3 days");
  await page.goto("./#/today");
  await hold(page, walk);
  await expect(page.getByRole("dialog")).toContainText("🔥 3 days, best 3");
  await page.getByRole("button", { name: "Streak history" }).click();
  await expect(page.getByRole("dialog").getByRole("listitem")).toHaveText([
    /Mon, 7 Dec 2026 – Wed, 9 Dec 2026.*3 days \(best\)/,
  ]);
});

test("four times a week: a free day is no miss", async ({ page }) => {
  await openDemo(page, (data) => {
    data.entries = data.entries.filter((e) => e.habitId !== "stretch");
  });
  await page.goto("./#/week");
  await chip(page, "Gym").click();
  const cell = (day: string) =>
    page.getByRole("button", { name: new RegExp(`^Stretching, ${day}`) });
  await expect(cell("Mon, 7 Dec")).toHaveAccessibleName(/not needed yet/);
  await cell("Mon, 7 Dec").click();
  await page.goto("./#/today");
  await expect(facts(page, "Stretching")).toHaveText("1 of 4 this week");
});

/** Edit the habit on this row. */
async function edit(page: Page, name: string) {
  await hold(page, row(page, name));
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  return page.getByRole("dialog");
}

test("'Also the past' changes only what was edited, and can be undone", async ({ page }) => {
  await openDemo(page, (data) => {
    const walk = data.habits.find((h) => h.id === "walk");
    const v = walk?.plan[0];
    if (walk && v)
      walk.plan = [
        { ...v, days: [0, 1, 2, 3, 4] },
        { ...v, from: "2026-12-01", days: [0, 1, 2, 3, 4, 5, 6] },
      ];
  });
  const sunday = page.getByRole("button", { name: /^Walk 30 minutes, Sun, 29 Nov/ });
  await page.goto("./#/month/2026-11");
  const before = await sunday.getAttribute("aria-label");
  await page.goto("./#/today");
  const sheet = await edit(page, "Walk 30 minutes");
  await sheet.getByRole("button", { name: "At", exact: true }).click();
  await sheet.getByRole("button", { name: "Also the past" }).click();
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(when(page, "Walk 30 minutes")).toContainText("08:00");
  await page.goto("./#/month/2026-11");
  await expect(sunday).toHaveAccessibleName(before ?? "");
  await page.getByRole("button", { name: "Undo" }).click();
  await page.goto("./#/today");
  await expect(row(page, "Walk 30 minutes")).not.toHaveAccessibleName(/08:00/);
});

test("a weekly goal that is met waits for nothing more", async ({ page }) => {
  await openDemo(page, (data) => {
    data.habits = data.habits.filter((h) => h.id === "walk" || h.id === "coffee");
    const walk = data.habits.find((h) => h.id === "walk");
    if (walk)
      walk.plan = walk.plan.map((v) => ({
        ...v,
        time: { kind: "at", time: "07:00" },
        goal: { period: "week", target: 2 },
      }));
    data.entries = ["2026-12-07", "2026-12-08"].map((date) => ({
      habitId: "walk",
      date,
      count: 1,
      skipped: false,
      doneAt: [null],
      updatedAt: "",
    }));
  });
  await expect(when(page, "Walk 30 minutes")).toHaveText("07:00");
  await expect(facts(page, "Walk 30 minutes")).toContainText("2 of 2 this week");
  await expect(show(page, "Black coffee")).toBeVisible();
  await expect(word(page)).toHaveText("Next");
  // Last week says "that week".
  await page.goto("./#/day/2026-12-02");
  await expect(facts(page, "Walk 30 minutes")).toHaveText("0 of 2 that week");
});

test("a skipped habit does not warn about its streak", async ({ page }) => {
  await openDemo(page);
  const coffee = row(page, "Black coffee");
  await expect(coffee).toHaveAccessibleName(/ends today if not done/);
  await hold(page, coffee);
  await page.getByRole("button", { name: /^Skip/ }).click();
  await expect(coffee).toHaveAccessibleName(/skipped/);
  await expect(coffee).not.toHaveAccessibleName(/ends today/);
});

test("a new dose gets a time of its own, and times are kept in order", async ({ page }) => {
  await openDemo(page);
  await chip(page, "Medicine").click();
  const sheet = await edit(page, "Metformin");
  await sheet.getByRole("button", { name: "More: Times a day" }).click();
  await sheet.getByRole("button", { name: "More: Times a day" }).click();
  const times = sheet.locator('input[type="time"]');
  const values = await times.evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value));
  expect(new Set(values).size).toBe(4);
  await sheet.getByLabel("1.").fill("21:30");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(when(page, "Metformin")).toHaveText("12:00, 14:00, 20:00, 21:30, late");
});

test("a range past midnight still waits after midnight, and counts as on time", async ({
  page,
}) => {
  await openDemo(page, (data) => {
    data.habits = data.habits.filter((h) => h.id === "wake");
    const [wake] = data.habits;
    if (wake)
      wake.plan = wake.plan.map((v) => ({
        ...v,
        time: { kind: "window", start: "22:30", end: "01:00" },
      }));
    data.entries = [];
  });
  await page.clock.setSystemTime(new Date("2026-12-10T00:10:00"));
  await page.clock.runFor(61_000);
  await expect(word(page)).toHaveText("Now");
  // Folded away in All: it is still found, on the evening before.
  await chip(page, "All").click();
  await page.getByRole("button", { name: /^📄 Daily/, expanded: true }).click();
  await show(page, "Wake").click();
  await expect(row(page, "Wake")).toBeFocused();
  await expect(row(page, "Wake")).toHaveAccessibleName(/Wed, 9 Dec 2026.*now/);
  await row(page, "Wake").click();
  await expect(row(page, "Wake")).toHaveAttribute("aria-pressed", "true");
  const doneAt = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open("habit-tracker");
        open.onsuccess = () => {
          const all = open.result.transaction("entries").objectStore("entries").getAll();
          all.onsuccess = () => resolve(all.result.map((e) => typeof e.doneAt[0]));
        };
      }),
  );
  expect(doneAt).toEqual(["string"]);
});

test("a part of the day keeps a name", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/parts");
  const name = page.getByLabel("Name").first();
  await name.fill("");
  await name.blur();
  await expect(name).toHaveValue("Morning");
  await name.fill("Early");
  await name.blur();
  await page.reload();
  await expect(page.getByLabel("Name").first()).toHaveValue("Early");
});

test("mending a missed day joins two runs and celebrates", async ({ page }) => {
  await openDemo(page, (data) => {
    data.entries = ["2026-12-05", "2026-12-06", "2026-12-08", "2026-12-09"].map((date) => ({
      habitId: "walk",
      date,
      count: 1,
      skipped: false,
      doneAt: [null],
      updatedAt: "",
    }));
  });
  await page.goto("./#/day/2026-12-07");
  const walk = row(page, "Walk 30 minutes");
  // The day is over and was missed: nothing left of the two days before it.
  await expect(walk).not.toHaveAccessibleName(/streak/);
  await walk.click();
  await expect(page.getByText("Walk 30 minutes: 5 days in a row!")).toBeVisible();
  await expect(walk).toHaveAccessibleName(/streak 3 days/);
});

test("what is next is what comes first on the screen, and Done moves on", async ({ page }) => {
  await openDemo(page, (data) => {
    const time = { kind: "at", time: "18:30" } as const;
    // "a" is the first by id and the last on the page.
    const walk = data.habits.find((h) => h.id === "walk");
    if (!walk) throw new Error("no walk");
    data.habits = [
      { ...walk, id: "a", name: "Second", order: 2, plan: walk.plan.map((v) => ({ ...v, time })) },
      { ...walk, id: "z", name: "First", order: 1, plan: walk.plan.map((v) => ({ ...v, time })) },
    ];
    data.entries = [];
  });
  const topBar = page.locator('meta[name="theme-color"]');
  await expect(topBar).toHaveAttribute("content", "#eeeeeb");
  await expect(word(page)).toHaveText("Now · 2 waiting");
  await show(page, "First").click();
  await expect(row(page, "First")).toBeFocused();
  // A double tap is one tick: the one that takes its place is left alone.
  await next(page).getByRole("button", { name: "Done: First" }).dblclick();
  await expect(row(page, "First")).toHaveAttribute("aria-pressed", "true");
  await expect(show(page, "Second")).toBeVisible();
  await expect(row(page, "Second")).toHaveAttribute("aria-pressed", "false");
  await page.waitForTimeout(450);
  await next(page).getByRole("button", { name: "Done: Second" }).click();
  await expect(next(page)).toContainText("All habits done");
  // It does not say that nothing is left while something is.
  await expect(next(page)).toContainText("1 to-do left");
  await page.getByRole("button", { name: "Call the dentist" }).first().click();
  await expect(next(page)).toContainText("Nothing left today");
  // The day is full to its top, and the bar of the phone above it goes along.
  await expect(topBar).toHaveAttribute("content", "#ffd23f");
});

test("clearing the ticks of a past day goes by that day's doses", async ({ page }) => {
  await openDemo(page, (data) => {
    const m = data.habits.find((h) => h.id === "metformin");
    const old = m?.plan[0];
    if (!m || !old) throw new Error("no metformin");
    // Twice a day until yesterday, once from today on.
    m.plan = [old, { ...old, from: "2026-12-09", doses: 1, doseTimes: [] }];
    data.entries = [
      {
        habitId: "metformin",
        date: "2026-12-08",
        count: 1,
        skipped: false,
        doneAt: [null],
        updatedAt: "",
      },
    ];
  });
  await page.goto("./#/day/2026-12-08");
  await chip(page, "Medicine").click();
  await hold(page, row(page, "Metformin"));
  await page.getByRole("button", { name: "Clear the tick" }).click();
  await expect(facts(page, "Metformin")).toContainText("0 of 2");
});
