import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { chip, hold, openAt, openDemo, row, summary, TODAY } from "./helpers.ts";

/** Presses a button that saves a file, and returns the file. */
async function saved(page: Page, press: () => Promise<void>) {
  const [download] = await Promise.all([page.waitForEvent("download"), press()]);
  const text = readFileSync(await download.path(), "utf8");
  return { name: download.suggestedFilename(), text, data: JSON.parse(text) };
}
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const download = (page: Page) => saved(page, () => button(page, "Download backup").click());
const choose = (page: Page, text: string, name = "file.json") =>
  page
    .getByLabel("File to import")
    .setInputFiles({ name, mimeType: "application/json", buffer: Buffer.from(text) });

const contents = ({ exportedAt: _, ...rest }: Record<string, unknown>) => {
  for (const key of ["pages", "sections", "habits", "notes", "todos", "entries"])
    (rest[key] as { id?: string; habitId?: string; date?: string }[]).sort((a, b) =>
      `${a.id ?? a.habitId}${a.date}` < `${b.id ?? b.habitId}${b.date}` ? -1 : 1,
    );
  return rest;
};

test("export, erase, import gives identical data", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/settings");
  await page
    .getByRole("region", { name: "Appearance" })
    .getByRole("button", { name: "Dark" })
    .click();
  await page.goto("./#/backup");
  const before = await download(page);
  expect(before.name).toBe(`habits-backup-${TODAY}.json`);

  await button(page, "Erase…").click();
  await button(page, "Erase").click();
  await expect(button(page, /Add my first habit/)).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  // A new phone starts here, with the file from the old one.
  await button(page, "I have a backup file").click();
  await choose(page, before.text);
  await expect(
    page.getByText(/From Wed, 9 Dec 2026: 3 pages, 5 sections, 12 habits/),
  ).toBeVisible();
  await button(page, "Import").click();
  await expect(row(page, "Wake")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await page.goto("./#/backup");
  expect(contents((await download(page)).data)).toEqual(contents(before.data));
});

test("the app starts light on a dark device, and System follows the device", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await openAt(page);
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.goto("./#/settings");
  await page.getByRole("button", { name: "System", exact: true }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(html).toHaveAttribute("data-theme", "light");
});

test("replacing saves what was there first, and can be undone", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/backup");
  const { data } = await download(page);
  data.habits = data.habits.filter((h: { id: string }) => h.id === "wake");
  data.entries = [];
  await choose(page, JSON.stringify(data));
  const before = await saved(page, () => button(page, "Replace everything").click());
  expect(before.data.habits).toHaveLength(12);
  await expect(page.locator(".habit-row")).toHaveCount(1);
  await button(page, "Undo").click();
  await expect(page.locator(".habit-row")).toHaveCount(7);
  await page.reload();
  await expect(page.locator(".habit-row")).toHaveCount(7);
  await expect(row(page, "Black coffee")).toBeVisible();
});

test("merging adds and updates, and keeps the settings", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/backup");
  const { data } = await download(page);
  const later = "2027-01-01T00:00:00.000Z";
  Object.assign(
    data.habits.find((h: { id: string }) => h.id === "wake"),
    { name: "Wake at six", updatedAt: later },
  );
  data.entries.push({ habitId: "coffee", date: TODAY, count: 1, updatedAt: later });
  data.settings.theme = "dark";
  await choose(page, JSON.stringify(data));
  await expect(page.getByText(/Adds 1 and updates 1\./)).toBeVisible();
  await expect(page.getByText("Not everything in this file can be used")).toHaveCount(0);
  await button(page, "Merge").click();
  await expect(row(page, "Wake at six")).toBeVisible();
  await expect(row(page, "Black coffee")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  // The same file again has nothing new.
  await page.goto("./#/backup");
  await choose(page, JSON.stringify(data));
  await expect(page.getByText("Everything in the file is here already.")).toBeVisible();
  await expect(button(page, "Merge")).toBeDisabled();
  await page.keyboard.press("Escape");
  // A template on its own is something new too.
  data.settings.templates = [
    {
      id: "mine",
      name: "Mine",
      emoji: "",
      color: "teal",
      description: "",
      sections: [{ name: "A" }],
    },
  ];
  await choose(page, JSON.stringify(data));
  await button(page, "Merge").click();
  await expect(page.getByText("Merged: 1 added, 0 updated.")).toBeVisible();
});

test("a bad file is refused in plain words, and a damaged one shows what is missing", async ({
  page,
}) => {
  await openDemo(page);
  await page.goto("./#/backup");
  const alert = page.getByRole("alert");
  await choose(page, "hello");
  await expect(alert).toHaveText(/not a backup file/);
  await choose(page, '{"app":"habit-tracker","schemaVersion":77}');
  await expect(alert).toHaveText(/newer version of the app/);
  const { data } = await download(page);
  data.habits.pop();
  await choose(page, JSON.stringify(data));
  await expect(page.getByText(/tick belongs to a habit that is not in the file/)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("./#/today");
  await expect(row(page, "Wake")).toBeVisible();
});

test("a page becomes a template, and a file for someone else", async ({ page }) => {
  await openDemo(page);
  await hold(page, chip(page, "Medicine"));
  await button(page, "Save as a template").click();
  await page.goto("./#/templates");
  await expect(page.getByRole("heading", { name: "Your templates" })).toBeVisible();
  await button(page, /Medicine.*Saved from your page/).click();
  const file = await saved(page, () => button(page, "Save as a file").click());
  expect(file.name).toBe("habits-template-medicine.json");
  await button(page, "Delete template").click();
  await expect(page.getByRole("heading", { name: "Your templates" })).toHaveCount(0);

  await page.goto("./#/backup");
  await choose(page, file.text);
  await expect(page.getByRole("dialog")).toContainText("Metformin");
  await button(page, "Add page with 2 habits").click();
  await expect(row(page, "Metformin")).toBeVisible();
  await expect(row(page, "Metformin")).toHaveAccessibleName(/08:00, 20:00/);
});

/** The colours on the page now, as the styles see them. */
const colors = (page: Page) =>
  page.evaluate(() => {
    const css = getComputedStyle(document.documentElement);
    return [css.getPropertyValue("--accent"), css.getPropertyValue("--bg")];
  });
const theme = (page: Page, name: "In light" | "In dark") => page.getByRole("region", { name });

test("settings only: another device looks the same and keeps its habits", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/settings");
  await theme(page, "In light").getByRole("button", { name: "Teal" }).click();
  await theme(page, "In dark").getByRole("button", { name: "Night" }).click();
  await button(page, "Dark").click();
  await page.goto("./#/backup");
  const file = await saved(page, () => button(page, "Settings only").click());
  await page.goto("./#/settings");
  await button(page, "Reset settings…").click();
  await button(page, "Reset settings").click();
  await expect.poll(() => colors(page)).toEqual(["#ffd23f", "#ffffff"]);
  await page.goto("./#/backup");
  await choose(page, file.text);
  await button(page, "Use these settings").click();
  await expect.poll(() => colors(page)).toEqual(["#ffd23f", "#11151f"]);
  await page.goto("./#/settings");
  await button(page, "Light").click();
  await expect.poll(() => colors(page)).toEqual(["#56d3c4", "#ffffff"]);
  await page.goto("./#/today");
  await expect(row(page, "Wake")).toBeVisible();
});

test("settings from another device leave your templates and parts of the day alone", async ({
  page,
}) => {
  await openDemo(page);
  await page.goto("./#/backup");
  const file = await saved(page, () => button(page, "Settings only").click());
  await page.goto("./#/parts");
  await button(page, /Add/).click();
  await page.goto("./#/today");
  await hold(page, chip(page, "Medicine"));
  await button(page, "Save as a template").click();
  await page.goto("./#/backup");
  await choose(page, file.text);
  await button(page, "Use these settings").click();
  await expect(page.getByText("Settings imported.")).toBeVisible();
  const { data } = await saved(page, () => button(page, "Settings only").click());
  expect(data.settings.templates).toHaveLength(1);
  expect(data.settings.dayParts).toHaveLength(file.data.settings.dayParts.length + 1);
});

test("a folder turned on again after an erase gets a file of its own", async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, {
      showDirectoryPicker: async () =>
        (await navigator.storage.getDirectory()).getDirectoryHandle("picked", { create: true }),
    });
  });
  await openAt(page);
  const start = async (name: string) => {
    await button(page, /Add my first habit/).click();
    await page.getByLabel("Name").fill(name);
    await button(page, "Add").click();
    await button(page, "Turn on").click();
    await expect(page.getByText(/Automatic backup is on/)).toBeVisible();
  };
  await start("Before");
  await page.goto("./#/backup");
  await button(page, "Erase…").click();
  await button(page, "Erase").click();
  await start("After");
  const files = () =>
    page.evaluate(async () => {
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle("picked");
      const names: string[] = [];
      for await (const handle of (
        dir as unknown as { values(): AsyncIterable<FileSystemFileHandle> }
      ).values())
        names.push(JSON.parse(await (await handle.getFile()).text()).habits[0]?.name);
      return names.sort();
    });
  // While a file is being written it is empty for a moment.
  await expect.poll(() => files().catch(() => null)).toEqual(["After", "Before"]);
});

test("erasing while a backup is being written leaves it whole", async ({ page }) => {
  await page.addInitScript(() => {
    const slow = window as unknown as { hold: boolean; free?: () => void };
    Object.assign(window, {
      showDirectoryPicker: async () =>
        (await navigator.storage.getDirectory()).getDirectoryHandle("picked", { create: true }),
    });
    // A folder in the cloud takes its time.
    const { getFileHandle } = FileSystemDirectoryHandle.prototype;
    FileSystemDirectoryHandle.prototype.getFileHandle = async function (...args) {
      if (slow.hold) await new Promise<void>((free) => Object.assign(slow, { free }));
      return getFileHandle.apply(this, args);
    };
  });
  await openAt(page);
  await button(page, /Add my first habit/).click();
  await page.getByLabel("Name").fill("Walk");
  await button(page, "Add").click();
  await button(page, "Turn on").click();
  await expect(page.getByText(/Automatic backup is on/)).toBeVisible();
  await page.evaluate(() => Object.assign(window, { hold: true }));
  await page.locator(".habit-row").click();
  await page.waitForFunction(() => "free" in window);
  await page.goto("./#/backup");
  await button(page, "Erase…").click();
  await button(page, "Erase").click();
  await expect(button(page, /Add my first habit/)).toBeVisible();
  await page.evaluate(() => {
    const slow = window as unknown as { hold: boolean; free: () => void };
    slow.hold = false;
    slow.free();
  });
  const saved = () =>
    page.evaluate(async () => {
      const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("picked");
      const out: string[] = [];
      for await (const handle of (
        dir as unknown as { values(): AsyncIterable<FileSystemFileHandle> }
      ).values()) {
        const { habits, entries } = JSON.parse(await (await handle.getFile()).text());
        out.push(`${habits.length} ${entries.length}`);
      }
      return out;
    });
  await expect.poll(() => saved().catch(() => null)).toContain("1 1");
  expect(await saved()).not.toContain("0 0");
});

test("calendar settings change weeks, the clock, the night and the future", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/settings");
  const calendar = page.getByRole("region", { name: "Calendar and time" });
  await calendar.getByRole("button", { name: "Sunday" }).click();
  await calendar.getByRole("button", { name: "6:30 pm" }).click();
  await calendar.getByText("Allow ticking future days").click();
  await calendar.getByText("Week numbers in the calendar").click();
  await calendar.getByLabel(/The day ends at/).selectOption("3:00");

  await page.goto("./#/today");
  await expect(row(page, "Wake")).toHaveAccessibleName(/6:00 am/);
  await page.getByRole("button", { name: /Choose a date/ }).click();
  await expect(page.getByRole("dialog").getByRole("columnheader").first()).toHaveText("Sun");
  await expect(page.getByRole("button", { name: /Open week/ })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.goto("./#/week");
  await expect(page.getByRole("columnheader").filter({ hasText: "6" }).first()).toContainText("S");
  await button(page, /^Wake, Sat, 12 Dec 2026/).click();
  await expect(button(page, /^Wake, Sat, 12 Dec 2026, done/)).toBeVisible();

  // Half past one in the night: still Wednesday.
  await page.goto("./#/today");
  await page.clock.setSystemTime(new Date("2026-12-10T01:30:00"));
  await page.clock.runFor(11_000);
  await expect(button(page, /Choose a date. Showing Wed, 9 Dec/)).toBeVisible();
  await page.clock.setSystemTime(new Date("2026-12-10T03:00:00"));
  await page.clock.runFor(11_000);
  await expect(button(page, /Choose a date. Showing Thu, 10 Dec/)).toBeVisible();
});

test("a day to come can be skipped from Today, and cleared once that is off again", async ({
  page,
}) => {
  await openDemo(page);
  const future = page.getByText("Allow ticking future days");
  await page.goto("./#/settings");
  await future.click();
  await page.goto("./#/day/2026-12-11");
  await row(page, "Wake").click();
  await hold(page, row(page, "Black coffee"));
  await button(page, "Skip this day").click();
  await expect(row(page, "Black coffee")).toHaveAccessibleName(/skipped/);
  await page.goto("./#/settings");
  await future.click();
  await page.goto("./#/day/2026-12-11");
  await hold(page, row(page, "Wake"));
  await button(page, "Clear the tick").click();
  await expect(row(page, "Wake")).toHaveAttribute("aria-pressed", "false");
  await hold(page, row(page, "Black coffee"));
  await button(page, "Do not skip this day").click();
  await expect(row(page, "Black coffee")).not.toHaveAccessibleName(/skipped/);
});

test("a new habit starts with the defaults from Settings", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/settings");
  const card = page.getByRole("region", { name: "New habits" });
  // One colour for everything, until each habit may have its own.
  await expect(card.getByRole("button", { name: "pink" })).toHaveCount(0);
  await page.getByText("A colour for each habit").click();
  await card.getByLabel(/Emoji/).fill("⭐");
  await card.getByRole("button", { name: "Weekdays" }).click();
  await card.getByRole("button", { name: "pink" }).click();
  await page.goto("./#/new");
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByLabel(/Emoji/)).toHaveValue("⭐");
  await expect(sheet.getByRole("button", { name: "Saturday" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(sheet.getByRole("button", { name: "pink" })).toHaveAttribute("aria-pressed", "true");
});

test("a section's own time goes before the usual times of the doses", async ({ page }) => {
  await openDemo(page, (data) => {
    data.sections = data.sections.map((s) => ({
      ...s,
      defaults: { time: { kind: "at", time: "22:00" } },
    }));
  });
  await page.goto("./#/settings");
  const card = page.getByRole("region", { name: "New habits" });
  await card.getByRole("button", { name: "More: Times a day" }).click();
  await page.goto("./#/new");
  await expect(page.getByRole("dialog").getByLabel("At", { exact: true })).toHaveValue("22:00");
});

test("without the question, a deleted habit still comes back with Undo", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/settings");
  await page.getByText("Ask before deleting").click();
  await page.goto("./#/today");
  await hold(page, row(page, "Wake"));
  await button(page, "Delete…").click();
  await expect(row(page, "Wake")).toHaveCount(0);
  await button(page, "Undo").click();
  await expect(row(page, "Wake")).toBeVisible();
  await expect(summary(page)).toContainText("0 of 9 done");
});

test("a browser without automatic backup is reminded after two weeks", async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "showDirectoryPicker");
  });
  await openDemo(page);
  await expect(page.getByText("There is no backup yet.")).toBeVisible();
  const { data } = await saved(page, () => button(page, "Back up now").click());
  expect(data.habits).toHaveLength(12);
  await expect(page.getByText("There is no backup yet.")).toHaveCount(0);
  await page.clock.setSystemTime(new Date("2026-12-24T09:00:00"));
  await page.reload();
  await expect(page.getByText("Last backup: 14 days ago.")).toBeVisible();
  await button(page, "Tomorrow").click();
  await expect(page.getByText(/Last backup:/)).toHaveCount(0);
});

test("looks: every appearance setting changes the screen and survives a reload", async ({
  page,
}) => {
  await openDemo(page);
  const look = (el: string, property: string) =>
    page
      .locator(el)
      .first()
      .evaluate((e, p) => getComputedStyle(e).getPropertyValue(p), property);
  const height = await look(".habit-row", "height");
  // Square until it is changed.
  expect(await look(".tick", "border-radius")).toBe("8px");
  await page.goto("./#/settings");
  const card = page.getByRole("region", { name: "Appearance" });
  for (const name of ["Compact", "Round"]) await card.getByRole("button", { name }).click();
  await card.getByText("Show the emoji of habits").click();
  await card.getByText("Shade weekends in the grid").click();
  await page.reload();
  await page.goto("./#/today");
  await row(page, "Wake").waitFor();
  expect(Number.parseFloat(await look(".tick", "border-radius"))).toBeGreaterThan(10);
  expect(await look(".habit-emoji", "display")).toBe("none");
  expect(Number.parseFloat(await look(".habit-row", "height"))).toBeLessThan(
    Number.parseFloat(height),
  );
  await page.goto("./#/week");
  await expect(page.locator(".cell.is-weekend").first()).not.toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0)",
  );
});

test("light and dark have their own colours, seen before they are saved", async ({ page }) => {
  await openDemo(page);
  await expect.poll(() => colors(page)).toEqual(["#ffd23f", "#ffffff"]);
  await page.goto("./#/settings");
  const [light, dark] = [theme(page, "In light"), theme(page, "In dark")];
  const shown = (of: typeof light) =>
    of
      .locator(".preview")
      .evaluate((el) =>
        ["--accent", "--bg"].map((name) => getComputedStyle(el).getPropertyValue(name)),
      );
  await expect(light.getByRole("button", { name: "Yellow" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(light.getByRole("button", { name: /^Back to/ })).toHaveCount(0);

  await light.getByRole("button", { name: "Blue" }).click();
  await light.getByRole("button", { name: "Cream" }).click();
  await expect.poll(() => colors(page)).toEqual(["#7fb5ff", "#faf6ee"]);
  // The other theme keeps its own.
  expect(await shown(light)).toEqual(["#7fb5ff", "#faf6ee"]);
  expect(await shown(dark)).toEqual(["#ffd23f", "#141414"]);

  // Any colour at all: the example follows the picker, the app waits until it closes.
  const picker = dark.getByLabel("Any other colour", { exact: true });
  await picker.evaluate((el: HTMLInputElement) => {
    el.value = "#00aa55";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect.poll(() => shown(dark)).toEqual(["#00aa55", "#141414"]);
  await button(page, "Dark").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await colors(page)).toEqual(["#ffd23f", "#141414"]);
  await picker.fill("#00aa55");
  await expect.poll(() => colors(page)).toEqual(["#00aa55", "#141414"]);

  await page.reload();
  await expect.poll(() => colors(page)).toEqual(["#00aa55", "#141414"]);
  await button(page, "Light").click();
  await expect.poll(() => colors(page)).toEqual(["#7fb5ff", "#faf6ee"]);

  // Back to how it came, for one of them only.
  await light.getByRole("button", { name: "Back to yellow on white" }).click();
  await expect.poll(() => colors(page)).toEqual(["#ffd23f", "#ffffff"]);
  expect(await shown(dark)).toEqual(["#00aa55", "#141414"]);
});

test("a colour that would hide the words or the ticks is said to be one", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/settings");
  const light = theme(page, "In light");
  await light.getByLabel("Any other background").fill("#333333");
  await expect(light).toContainText("The background is made a little lighter");
  const [, bg = ""] = await colors(page);
  expect(Number.parseInt(bg.slice(1, 3), 16)).toBeGreaterThan(0xa0);
  await light.getByRole("button", { name: "White", exact: true }).click();
  await light.getByLabel("Any other colour", { exact: true }).fill("#f0f0ee");
  await expect(light).toContainText("This colour is close to the background");
});

test("a habit's own colour is only used when that is switched on", async ({ page }) => {
  await openDemo(page);
  const tick = () =>
    row(page, "Wake")
      .locator(".tick")
      .evaluate((el) => getComputedStyle(el).getPropertyValue("--hc"));
  const accent = await tick();
  await page.goto("./#/settings");
  await page.getByText("A colour for each habit").click();
  await page.goto("./#/today");
  await expect.poll(tick).not.toBe(accent);
});
