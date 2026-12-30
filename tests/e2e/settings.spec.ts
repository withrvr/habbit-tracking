import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { demoData } from "../../scripts/demo-data.ts";
import { chip, hold, NOW, openAt, openDemo, row, TODAY } from "./helpers.ts";

const summary = (page: Page) => page.getByRole("region", { name: "Progress" });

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

test("settings only: another device looks the same and keeps its habits", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/settings");
  await button(page, "Simple").click();
  await page.goto("./#/backup");
  const file = await saved(page, () => button(page, "Settings only").click());
  await page.goto("./#/settings");
  await button(page, "Reset settings…").click();
  await button(page, "Reset settings").click();
  await expect(page.locator("html")).toHaveAttribute("data-look", "soft");
  await page.goto("./#/backup");
  await choose(page, file.text);
  await button(page, "Use these settings").click();
  await expect(page.locator("html")).toHaveAttribute("data-look", "simple");
  // Its accent is a setting of its own.
  await expect(page.locator("html")).toHaveAttribute("data-accent", "indigo");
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
  await expect(summary(page)).toContainText("0/9 done");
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
  const html = page.locator("html");
  const look = (el: string, property: string) =>
    page
      .locator(el)
      .first()
      .evaluate((e, p) => getComputedStyle(e).getPropertyValue(p), property);
  const height = await look(".habit-row", "height");
  await page.goto("./#/settings");
  const card = page.getByRole("region", { name: "Appearance" });
  for (const name of ["Simple", "Compact", "Round", "teal"])
    await button(page, name).first().click();
  await card.getByText("Show the emoji of habits").click();
  await card.getByText("Shade weekends in the grid").click();
  await page.reload();
  await page.goto("./#/today");
  await expect(html).toHaveAttribute("data-look", "simple");
  await expect(html).toHaveAttribute("data-accent", "teal");
  expect(await look(".tick", "border-radius")).toBe("50%");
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

test("text is readable in every accent, look and theme", async ({ page, isMobile }) => {
  test.skip(isMobile, "the colours are the same on every device");
  await openAt(page, NOW);
  const data = demoData(TODAY);
  expect(data.habits.length).toBeGreaterThan(0);
  const poor = await page.evaluate(() => {
    const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!canvas) throw new Error("no canvas");
    const root = document.documentElement;
    const probe = document.body.appendChild(document.createElement("i"));
    const light = (name: string) => {
      probe.style.color = `var(${name})`;
      canvas.fillStyle = getComputedStyle(probe).color;
      canvas.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = [...canvas.getImageData(0, 0, 1, 1).data].map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: string, b: string) => {
      const [x = 0, y = 0] = [light(a), light(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    const pairs = [
      ["--on-accent", "--accent"],
      ["--accent-text", "--card"],
      ["--accent-text", "--bg"],
      ["--accent-text", "--accent-soft"],
      ["--text", "--bg"],
      ["--muted", "--bg"],
      ["--muted", "--card"],
      ["--danger", "--card"],
    ] as const;
    const bad: string[] = [];
    for (const theme of ["light", "dark"])
      for (const look of ["soft", "simple"])
        for (const accent of "green blue purple pink teal orange red indigo amber cyan".split(
          " ",
        )) {
          Object.assign(root.dataset, { theme, look, accent });
          for (const [a, b] of pairs) {
            const c = contrast(a, b);
            if (c < 4.5) bad.push(`${theme} ${look} ${accent}: ${a} on ${b} ${c.toFixed(2)}`);
          }
        }
    return bad;
  });
  expect(poor).toEqual([]);
});
