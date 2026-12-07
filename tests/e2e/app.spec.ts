import { expect, type Page, test } from "@playwright/test";

/** Any request that leaves the app's own origin fails the test (ADR-002: no network calls). */
async function blockOtherOrigins(page: Page) {
  const outside: string[] = [];
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === "http://localhost:4173" || url.protocol === "data:") return route.continue();
    outside.push(url.href);
    return route.abort();
  });
  return outside;
}

const row = (page: Page, name: string) =>
  page.getByRole("button", { name: new RegExp(`^${name},`) });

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
  await expect(page.getByText("1/1 done")).toBeVisible();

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

  // Long-press opens the edit sheet.
  const habit = row(page, "Read");
  const box = await habit.boundingBox();
  if (!box) throw new Error("habit row not visible");
  await page.mouse.move(box.x + 40, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();

  await page.getByLabel("Name").fill("Read 10 pages");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(row(page, "Read 10 pages")).toBeVisible();

  const renamed = row(page, "Read 10 pages");
  const b2 = await renamed.boundingBox();
  if (!b2) throw new Error("habit row not visible");
  await page.mouse.move(b2.x + 40, b2.y + b2.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await page.getByRole("button", { name: "Delete habit…" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(row(page, "Read 10 pages")).toHaveCount(0);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Read 10 pages")).toBeVisible();
});
