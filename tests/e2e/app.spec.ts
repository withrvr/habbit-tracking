import { expect, type Page, test } from "@playwright/test";
import { hold, openDemo, row } from "./helpers.ts";

/** Any request that leaves the app's own origin fails the test (ADR-002: no network calls). */
async function blockOtherOrigins(page: Page) {
  const outside: string[] = [];
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "localhost" || url.protocol === "data:") return route.continue();
    outside.push(url.href);
    return route.abort();
  });
  return outside;
}

test("first launch shows onboarding with no default habits", async ({ page }) => {
  const outside = await blockOtherOrigins(page);
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Let's build your day" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Add my first habit/ })).toBeVisible();
  expect(outside).toEqual([]);
});

test("add a habit, tick it, and it stays ticked after reload", async ({ page }) => {
  const outside = await blockOtherOrigins(page);
  await page.goto("./");
  await page.getByRole("button", { name: /Add my first habit/ }).click();
  await page.getByLabel("Name").fill("Drink water");
  await page.getByRole("button", { name: "Add", exact: true }).click();

  const habit = row(page, "Drink water");
  await expect(habit).toHaveAttribute("aria-pressed", "false");
  await habit.click();
  await expect(habit).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "Progress" })).toContainText("1 of 1 done");

  await page.reload();
  await expect(row(page, "Drink water")).toHaveAttribute("aria-pressed", "true");
  expect(outside).toEqual([]);
});

test("a template adds its habits in sections", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Daily essentials/ }).click();
  await page.getByRole("button", { name: /^Add page with \d+ habits?$/ }).click();
  await expect(page.locator(".habit-row").first()).toBeVisible();
  expect(await page.locator(".habit-row").count()).toBeGreaterThan(1);
});

test("edit and delete a habit, then undo", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Add my first habit/ }).click();
  await page.getByLabel("Name").fill("Read");
  await page.getByRole("button", { name: "Add", exact: true }).click();

  // Hold it to open its menu.
  await hold(page, row(page, "Read"));
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Name").fill("Read 10 pages");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(row(page, "Read 10 pages")).toBeVisible();

  await hold(page, row(page, "Read 10 pages"));
  await page.getByRole("button", { name: "Delete…" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(row(page, "Read 10 pages")).toHaveCount(0);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Read 10 pages")).toBeVisible();
});

test("closing the new-habit shortcut returns to today", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Add my first habit/ }).click();
  await page.getByLabel("Name").fill("Walk");
  await page.getByRole("button", { name: "Add", exact: true }).click();

  await page.goto("./#/new");
  await expect(page.getByRole("heading", { name: "New habit" })).toBeVisible();
  await expect(page.getByLabel("Page and section")).not.toHaveValue("");
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /, today$/ })).toBeVisible();
  await expect(page).not.toHaveURL(/#\/new/);
  await page.reload();
  await expect(row(page, "Walk")).toBeVisible();
  await expect(page.getByRole("heading", { name: "New habit" })).toHaveCount(0);
});

test("template back stays in the app when templates was opened directly", async ({ page }) => {
  await page.goto("./#/templates");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Menu" })).toBeVisible();
});

test("header back on the first templates page stays in the app after a later visit", async ({
  page,
}) => {
  await page.goto("./#/templates");
  await page.getByRole("link", { name: "Today" }).click();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Add a page from a template" })).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Menu" })).toBeVisible();
  await expect(page).toHaveURL(/\/habbit-tracking\//);
});

test("browser back after leaving templates does not reopen templates", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("link", { name: "Menu" }).click();
  await page.getByRole("button", { name: /Add a page from a template/ }).click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Menu" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Add a page from a template" })).toHaveCount(0);
});

test("adding from All preselects a page and section", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Daily essentials/ }).click();
  await page.getByRole("button", { name: /^Add page with \d+ habits?$/ }).click();
  await page.getByRole("link", { name: "Menu" }).click();
  await page.getByRole("button", { name: /Add a page from a template/ }).click();
  await page.getByRole("button", { name: /Gym/ }).click();
  await page.getByRole("button", { name: /^Add page with \d+ habits?$/ }).click();
  await page.getByRole("button", { name: /^All\b/ }).click();
  await page.getByRole("button", { name: "Add a habit, section or page" }).click();
  await page.locator("dialog").getByRole("button", { name: "New habit" }).click();
  await expect(page.getByLabel("Page and section")).not.toHaveValue("");
});

test("a page with no habits can still be backed up", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Medicine/ }).click();
  await page.getByRole("button", { name: "Add page", exact: true }).click();
  await page.goto("./#/backup");
  await expect(page.getByRole("button", { name: /Download backup/ })).toBeEnabled();
});

test("a new emoji typed in the field replaces the old one", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Add my first habit/ }).click();
  const emoji = page.getByLabel("Emoji, any from your keyboard");
  await emoji.fill("🙂");
  await emoji.press("End");
  await emoji.pressSequentially("💧");
  await expect(emoji).toHaveValue("💧");
});

test("automatic backup writes a file to the chosen folder after a tick", async ({ page }) => {
  // Stand in for the folder picker with a folder in the origin's private file system.
  await page.addInitScript(() => {
    (
      window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }
    ).showDirectoryPicker = async () => {
      const root = await navigator.storage.getDirectory();
      return root.getDirectoryHandle("picked", { create: true });
    };
  });
  await page.goto("./");
  await page.getByRole("button", { name: /Add my first habit/ }).click();
  await page.getByLabel("Name").fill("Walk");
  await page.getByRole("button", { name: "Add", exact: true }).click();

  // Today suggests it; one tap turns it on.
  await page.getByRole("button", { name: "Turn on", exact: true }).click();
  await expect(page.getByText(/Automatic backup is on/)).toBeVisible();

  await row(page, "Walk").click();
  const read = () =>
    page.evaluate(async () => {
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle("picked");
      const names: string[] = [];
      for await (const name of (dir as unknown as { keys(): AsyncIterable<string> }).keys()) {
        names.push(name);
      }
      if (names.length !== 1 || !names[0]) return null;
      const file = await (await dir.getFileHandle(names[0])).getFile();
      return { name: names[0], data: JSON.parse(await file.text()) };
    });
  await expect
    .poll(async () => (await read())?.data.entries.length ?? 0, { timeout: 8000 })
    .toBe(1);
  const saved = await read();
  expect(saved?.name).toMatch(/^habits-auto-backup-\d{4}-\d{2}-\d{2}-[0-9a-f]{8}\.json$/);
  expect(saved?.data.habits[0].name).toBe("Walk");

  // Every kind of change is backed up on its own, not only ticks.
  await page.getByLabel("Add a to-do for this day").fill("Buy milk");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await read())?.data.todos.length ?? 0, { timeout: 8000 }).toBe(1);
  await page.getByRole("button", { name: "Note", exact: true }).click();
  await page.getByRole("textbox", { name: "Note" }).fill("Slept well");
  await page.keyboard.press("Escape");
  await expect.poll(async () => (await read())?.data.notes.length ?? 0, { timeout: 8000 }).toBe(1);

  await page.getByRole("link", { name: "Menu" }).click();
  await page.getByRole("button", { name: /Backup and data.*Automatic: on/ }).click();
  await expect(page.getByRole("heading", { name: "Automatic backup: on" })).toBeVisible();
});

test("a fresh install never overwrites the backup an earlier one left in the folder", async ({
  page,
}) => {
  await page.addInitScript(() => {
    (
      window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }
    ).showDirectoryPicker = async () => {
      const root = await navigator.storage.getDirectory();
      return root.getDirectoryHandle("picked", { create: true });
    };
  });
  const addAndBackUp = async (name: string) => {
    await page.goto("./");
    await page.getByRole("button", { name: /Add my first habit/ }).click();
    await page.getByLabel("Name").fill(name);
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByRole("button", { name: "Turn on", exact: true }).click();
    await expect(page.getByText(/Automatic backup is on/)).toBeVisible();
  };
  await addAndBackUp("Before the wipe");

  // The browser's data is cleared: the case backups exist for. The folder survives.
  await page.goto("./icons/icon.svg");
  await page.evaluate(async () => {
    localStorage.clear();
    for (const { name } of await indexedDB.databases()) {
      if (!name) continue;
      await new Promise((done, fail) => {
        const req = indexedDB.deleteDatabase(name);
        req.onsuccess = done;
        req.onerror = fail;
      });
    }
  });
  await addAndBackUp("After the wipe");

  const saved = await page.evaluate(async () => {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("picked");
    const names: string[] = [];
    for await (const file of (
      dir as unknown as { values(): AsyncIterable<FileSystemFileHandle> }
    ).values()) {
      const backup = JSON.parse(await (await file.getFile()).text());
      names.push(...backup.habits.map((h: { name: string }) => h.name));
    }
    return names.sort();
  });
  expect(saved).toEqual(["After the wipe", "Before the wipe"]);
});

test("going to another day and back never moves the page (#14)", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Add my first habit/ }).click();
  await page.getByLabel("Name").fill("Walk");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // The arrows stay under the finger, and what is above the list keeps its height.
  const place = async () => ({
    arrow: await page.getByRole("button", { name: "Previous day" }).boundingBox(),
    head: await page.locator(".hero, .page-head").boundingBox(),
  });
  const before = await place();
  const back = page.getByRole("button", { name: "Back to today" });
  await expect(back).toBeHidden();

  await page.getByRole("button", { name: "Previous day" }).click();
  await expect(page.getByRole("button", { name: /^Choose a date.*yesterday$/ })).toBeVisible();
  expect(await place()).toEqual(before);
  await back.click();
  await expect(back).toBeHidden();
  expect(await place()).toEqual(before);
});

test("a mistyped year is refused", async ({ page }) => {
  await openDemo(page);
  const save = page.getByRole("button", { name: "Save" });
  await row(page, "Vitamins").click({ button: "right" });
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Tracked from").fill("0202-12-02");
  await save.click();
  await expect(page.getByLabel("Tracked from")).toBeFocused();
  await page.getByLabel("Tracked from").fill("2026-12-02");
  await save.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page
    .getByRole("button", { name: /^More for / })
    .last()
    .click();
  await page.getByLabel("Day", { exact: true }).fill("0202-12-02");
  await save.click();
  await expect(page.getByLabel("Day", { exact: true })).toBeFocused();
});

test("a tick is kept even when the app closes the same instant", async ({ page }) => {
  await openDemo(page);
  for (let round = 0; round < 6; round++) {
    const vitamins = row(page, "Vitamins");
    const before = await vitamins.getAttribute("aria-pressed");
    await vitamins.evaluate((el: HTMLElement) => {
      el.click();
      location.reload();
    });
    await page.waitForLoadState();
    await expect(row(page, "Vitamins")).toHaveAttribute("aria-pressed", String(before !== "true"));
  }
});

test("a setting is kept even when the app closes the same instant", async ({ page }) => {
  await openDemo(page);
  // Several rounds: a save that is too slow only shows now and then.
  for (const theme of ["dark", "light", "dark", "light", "dark", "light"]) {
    await page.evaluate((label) => {
      document.querySelector<HTMLElement>(`button[aria-label="${label}"]`)?.click();
      location.reload();
    }, `Use ${theme} theme`);
    await page.waitForLoadState();
    await page.locator(".habit-row").first().waitFor();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  }
});

test("a page left before its background files arrived reports no error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // What a reload in the first second does to a file on its way.
  await page.route(/assets\/(shortcuts|reminders)-/, (route) => route.abort());
  const stopped = Promise.all(
    ["shortcuts", "reminders"].map((file) =>
      page.waitForEvent("requestfailed", (r) => r.url().includes(`/${file}-`)),
    ),
  );
  await page.goto("./");
  await stopped;
  await expect(page.getByRole("button", { name: "Add my first habit" })).toBeVisible();
  expect(errors).toEqual([]);
});
