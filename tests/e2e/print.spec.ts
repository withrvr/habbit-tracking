import { expect, type Page, test } from "@playwright/test";
import { openDemo, openWeeks } from "./helpers.ts";

/** Pages and their size in points, read from a PDF as Chrome's print dialog would save it. */
async function pdf(page: Page) {
  const text = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  const sizes = [...text.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)];
  return sizes.map((m) => [Math.round(Number(m[1])), Math.round(Number(m[2]))]);
}
const LANDSCAPE = [842, 595];
const PORTRAIT = [595, 842];

const line = async (page: Page, name: string) => {
  const row = page.locator(".paper tr").filter({ hasText: name });
  await row.waitFor();
  return (await row.getByRole("cell").allInnerTexts()).map((t) => t.trim());
};

test("a month prints on one A4 page, filled in and blank", async ({ page }) => {
  await openWeeks(page);
  await page.goto("./#/print/month/2026-12?page=daily");
  // Since 1 December: x x x . . x | x x . and the rest of the month is still to come.
  await expect(page.getByRole("heading", { name: "December 2026" })).toBeVisible();
  const walk = await line(page, "Walk");
  expect(walk.slice(0, 9)).toEqual(["✓", "✓", "✓", "", "", "✓", "✓", "✓", ""]);
  expect(walk.slice(-2)).toEqual(["31", "6"]);
  expect(await pdf(page)).toEqual([LANDSCAPE]);

  await page.getByRole("button", { name: "Blank" }).click();
  await expect(page).toHaveURL(/blank=1/);
  expect(new Set(await line(page, "Walk"))).toEqual(new Set(["", "31"]));
  expect(await pdf(page)).toEqual([LANDSCAPE]);
});

test("a week prints with its times, doses and notes on one A4 page", async ({ page }) => {
  await openDemo(page);
  await page.goto("./#/print/week/2026-W50?page=medicine");
  const metformin = await line(page, "Metformin");
  expect(metformin[0]).toBe("08:00, 20:00");
  await expect(page.locator(".paper")).toContainText("Coffee after 4 pm was a mistake");
  expect(await pdf(page)).toEqual([PORTRAIT]);
  await page.getByRole("button", { name: "Blank" }).click();
  await expect(page.locator(".paper")).not.toContainText("mistake");
  expect(await pdf(page)).toEqual([PORTRAIT]);
});

test("each page of the app gets its own sheet, and only sheets are printed", async ({ page }) => {
  await openDemo(page);
  await page.addInitScript(() => {
    window.print = () => document.body.setAttribute("data-printed", document.title);
  });
  await page.goto("./#/menu");
  await page.reload();
  await page.getByRole("button", { name: "Print a sheet" }).click();
  await page.getByRole("combobox", { name: /^Page/ }).selectOption("All, each on its own sheet");
  await expect(page.locator(".paper")).toHaveCount(3);
  await page.getByRole("button", { name: "Previous month" }).click();
  expect(await pdf(page)).toEqual([LANDSCAPE, LANDSCAPE, LANDSCAPE]);
  await page.getByRole("button", { name: "Print or save as PDF" }).click();
  // The title becomes the name of the file.
  await expect(page.locator("body")).toHaveAttribute("data-printed", "Habits November 2026");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
  await expect(page.getByRole("region", { name: "What to print" })).toBeHidden();
  await expect(page.locator(".paper").first()).toBeVisible();
});

test("a list of ordinary length stays on one sheet", async ({ page }) => {
  await openDemo(page, (data) => {
    const [first] = data.habits;
    if (!first) throw new Error("no habits");
    data.notes = [];
    // With the 7 there are: 20 habits in 3 sections, as in the template "Full day routine".
    for (let i = 0; i < 13; i++) data.habits.push({ ...first, id: `more${i}`, name: `More ${i}` });
  });
  for (const sheet of ["month", "month/2026-12?blank=1&page=daily", "week", "week?blank=1"]) {
    await page.goto(`./#/print/${sheet}`);
    await page.locator(".paper").waitFor();
    await expect(page.locator(".paper-notes hr").first()).toBeAttached();
    expect((await pdf(page)).length, sheet).toBe(1);
  }
});

test("paper is white and narrow screens fit the options", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openDemo(page, (data) => {
    for (const p of data.pages) p.name = `${p.name} with a name that is longer than the screen is`;
    data.settings = { theme: "dark" };
  });
  await page.goto("./#/print/month");
  await page.locator(".paper").waitFor();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("html")).toHaveCSS("background-color", "rgb(255, 255, 255)");
});

test("a long list goes on over the page without cutting a line", async ({ page }) => {
  await openDemo(page, (data) => {
    const [first] = data.habits;
    if (!first) throw new Error("no habits");
    for (let i = 0; i < 40; i++)
      data.habits.push({ ...first, id: `more${i}`, name: `Habit ${"long ".repeat(12)}${i}` });
  });
  await page.goto("./#/print/month?page=daily");
  await page.locator(".paper").waitFor();
  expect(await pdf(page)).toEqual([LANDSCAPE, LANDSCAPE, LANDSCAPE]);
});

test("a blank sheet needs no habits", async ({ page }) => {
  await page.goto("./#/print/month?blank=1");
  await expect(page.locator(".paper tbody tr")).toHaveCount(17);
  expect(await pdf(page)).toEqual([LANDSCAPE]);
});
