import { expect, type Locator, type Page, test } from "@playwright/test";
import { chip, openDemo, row } from "./helpers.ts";

test.beforeEach(async ({ page }) => {
  // The keys are heard a moment after the first screen.
  await page.addInitScript(() => {
    const listen = window.addEventListener.bind(window);
    window.addEventListener = (type: string, ...rest: unknown[]) => {
      if (type === "keydown") document.documentElement.dataset.keys = "on";
      return (listen as (...all: unknown[]) => void)(type, ...rest);
    };
  });
  await openDemo(page);
  await page.clock.runFor(1000);
  await page.locator("[data-keys=on]").waitFor({ state: "attached" });
});

const title = (page: Page) => page.getByRole("button", { name: /^Choose a date/ });
const press = (page: Page, key: string) => page.keyboard.press(key);

test("arrows go through days, weeks and months, and t comes back", async ({ page }) => {
  await press(page, "ArrowLeft");
  await expect(title(page)).toHaveAccessibleName(/Tue, 8 Dec 2026/);
  await press(page, "ArrowRight");
  await press(page, "ArrowRight");
  await expect(title(page)).toHaveAccessibleName(/Thu, 10 Dec 2026/);
  await press(page, "t");
  await expect(page).toHaveURL(/#\/today$/);
  await page.goto("./#/month");
  await expect(title(page)).toHaveAccessibleName(/this month/);
  await press(page, "ArrowLeft");
  await expect(title(page)).toHaveAccessibleName(/November 2026/);
  // On a square the arrows walk the squares, also at the edge.
  await page.goto("./#/week");
  await page
    .getByRole("button", { name: /^Wake, Mon, 7 Dec/ })
    .first()
    .focus();
  await press(page, "ArrowLeft");
  await expect(title(page)).toHaveAccessibleName(/this week/);
  // Shift with an arrow selects text.
  await page.goto("./#/today");
  await expect(title(page)).toHaveAccessibleName(/, today$/);
  await press(page, "Shift+ArrowLeft");
  await expect(title(page)).toHaveAccessibleName(/, today$/);
});

test("the keys rest behind every sheet, and where they mean nothing", async ({ page }) => {
  // These sheets belong to their screen.
  await page.goto("./#/stats");
  await page.getByRole("button", { name: /^Range: Last/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  for (const key of ["c", "n", "?", "t"]) await press(page, key);
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(page).toHaveURL(/#\/stats$/);
  await press(page, "Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("./#/pages");
  await page.locator(".habit-row").nth(1).waitFor();
  await press(page, "2");
  await page.clock.runFor(500);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/#\/pages$/);
});

test("a row ticked by its number is not behind the tab bar", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 400 });
  for (let n = 1; n <= 7; n++) {
    await press(page, String(n));
    const focused = page.locator(".habit-row").nth(n - 1);
    await expect(focused).toBeFocused();
    const bottom = await focused.evaluate((el) => el.getBoundingClientRect().bottom);
    const bar = await page.locator(".tabbar").evaluate((el) => el.getBoundingClientRect().top);
    expect(bottom, `row ${n}`).toBeLessThanOrEqual(bar);
  }
});

test("the list of keys is in the Menu where there is a mouse", async ({ page, isMobile }) => {
  await page.goto("./#/menu");
  await page.getByRole("button", { name: "Settings" }).waitFor();
  await expect(page.getByRole("button", { name: /^Keyboard shortcuts/ })).toBeVisible({
    visible: !isMobile,
  });
});

test("a number ticks that habit, whatever the keyboard writes", async ({ page }) => {
  const second = page.locator(".habit-row").nth(1);
  const was = await second.getAttribute("aria-pressed");
  await press(page, "2");
  await expect(second).toHaveAttribute("aria-pressed", was === "true" ? "false" : "true");
  await expect(second).toBeFocused();
  // A Hindi layout: the same key, another letter.
  const key = (key: string, code: string, shiftKey = false) =>
    page.evaluate((init) => document.body.dispatchEvent(new KeyboardEvent("keydown", init)), {
      key,
      code,
      shiftKey,
      bubbles: true,
      cancelable: true,
    });
  await key("२", "Digit2");
  await expect(second).toHaveAttribute("aria-pressed", was ?? "");
  await key("ऍ", "Digit2", true);
  await expect(second).toHaveAttribute("aria-pressed", was ?? "");
  await key("य़", "Slash", true);
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
  await press(page, "Escape");
  await key("म", "KeyC");
  await expect(page).toHaveURL(/#\/compare/);
  await key("य", "Slash");
  await expect(page.getByRole("searchbox", { name: "Search notes" })).toBeFocused();
});

test("p goes round the pages", async ({ page }) => {
  await expect(chip(page, "Daily")).toHaveAttribute("aria-pressed", "true");
  for (const name of ["Gym", "Medicine", "All", "Daily"]) {
    await press(page, "p");
    await expect(chip(page, name)).toHaveAttribute("aria-pressed", "true");
  }
});

test("letters open forms, and stay letters while typing", async ({ page }) => {
  await press(page, "n");
  await expect(page.getByRole("dialog", { name: "New habit" })).toBeVisible();
  await page.getByLabel("Name", { exact: true }).fill("");
  await page.getByLabel("Name", { exact: true }).pressSequentially("nt2?");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("nt2?");
  await press(page, "Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await press(page, "s");
  await expect(page.getByRole("dialog", { name: "New section" })).toBeVisible();
  await press(page, "Escape");
  await press(page, "?");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toContainText(
    "Search notes",
  );
  await press(page, "Escape");
  await press(page, "/");
  await expect(page.getByRole("searchbox", { name: "Search notes" })).toBeFocused();
  await press(page, "c");
  await expect(page.getByRole("searchbox", { name: "Search notes" })).toHaveValue("c");
});

test("shortcuts can be turned off, and leave the browser's own alone", async ({ page }) => {
  await press(page, "Control+c");
  await expect(row(page, "Wake")).toBeVisible();
  await page.goto("./#/settings");
  await page.getByRole("switch", { name: /Keyboard shortcuts/ }).click();
  await page.goto("./#/today");
  await row(page, "Wake").waitFor();
  await press(page, "c");
  await press(page, "?");
  await expect(page).toHaveURL(/#\/today$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the shortcuts on the app icon open their screen", async ({ page, request }) => {
  const url = new URL("./manifest.webmanifest", page.url()).href;
  const manifest = await (await request.get(url)).json();
  const dialog = (name: RegExp) => page.getByRole("dialog", { name });
  const heading = (name: RegExp) => page.getByRole("heading", { level: 1, name });
  const opens: Record<string, Locator> = {
    "New habit": dialog(/^New habit$/),
    "New note": dialog(/9 Dec 2026/),
    Stats: heading(/^Stats$/),
    Compare: heading(/^Compare$/),
    Today: heading(/, today$/),
  };
  expect(manifest.shortcuts.map((s: { name: string }) => s.name)).toEqual(Object.keys(opens));
  for (const s of manifest.shortcuts) {
    await page.goto(new URL(s.url, url).href);
    await page.reload();
    await expect(opens[s.name] ?? page.locator("none"), s.name).toBeVisible();
  }
  for (const i of [
    ...manifest.icons,
    ...manifest.screenshots,
    ...manifest.shortcuts.flatMap((s: { icons: unknown[] }) => s.icons),
  ])
    expect((await request.get(new URL(i.src, url).href)).ok(), i.src).toBe(true);
});

test("launching the app again keeps what is on screen, a shortcut moves it", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "launchQueue", {
      value: {
        setConsumer: (consumer: (launch: { targetURL: string }) => void) => {
          const at = (hash: string) => consumer({ targetURL: location.href.split("#")[0] + hash });
          // What Chromium sends for the launch that opened the page, and again after a reload.
          at("#/stats");
          Object.assign(window, { launch: at });
        },
      },
    });
  });
  await page.reload();
  await row(page, "Wake").waitFor();
  await page.clock.runFor(1000);
  await page.locator("[data-keys=on]").waitFor({ state: "attached" });
  const launch = (hash: string) =>
    page.evaluate((h) => (window as unknown as { launch(h: string): void }).launch(h), hash);
  await launch("#/new/note");
  await page.locator("dialog textarea").fill("half a thou");
  await launch("#/today");
  await expect(page.locator("dialog textarea")).toHaveValue("half a thou");
  await launch("#/compare");
  await expect(page).toHaveURL(/#\/compare$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // Closing a form from the icon goes back to where one was, in one step.
  await launch("#/new");
  await expect(page.getByRole("dialog", { name: "New habit" })).toBeVisible();
  await page.getByLabel("Name", { exact: true }).fill("Half typed");
  await launch("#/new");
  await launch("#/today");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Half typed");
  await press(page, "Escape");
  await expect(page).toHaveURL(/#\/compare$/);
  await expect(page.getByRole("heading", { level: 1, name: /^Compare$/ })).toBeVisible();
  // Opened inside the app, it is as safe.
  await press(page, "n");
  await page.getByLabel("Name", { exact: true }).fill("Half typed too");
  await launch("#/new");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Half typed too");
});

test("before there is a page, the arrows go nowhere", async ({ page }) => {
  await page.evaluate(async () => {
    const done = (r: IDBRequest | IDBTransaction, name: string) =>
      new Promise((resolve) => r.addEventListener(name, resolve));
    const open = indexedDB.open("habit-tracker");
    await done(open, "success");
    const db = open.result;
    const all = db.transaction([...db.objectStoreNames], "readwrite");
    for (const name of db.objectStoreNames) all.objectStore(name).clear();
    await done(all, "complete");
    db.close();
  });
  await page.reload();
  await page.getByRole("button", { name: /Start empty|Add my first habit/ }).waitFor();
  await page.clock.runFor(1000);
  await page.locator("[data-keys=on]").waitFor({ state: "attached" });
  await press(page, "ArrowLeft");
  await page.clock.runFor(500);
  expect(page.url()).not.toContain("#/day/");
});
