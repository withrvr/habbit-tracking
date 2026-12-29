/**
 * Capture every current screen at phone, tablet, and desktop sizes.
 * Run after `npm run build && npm run preview`:
 *   node scripts/capture-lookbook.mjs
 */
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const base = process.env.LOOKBOOK_URL ?? "http://127.0.0.1:4173/habbit-tracking/";
const outDir = "lookbook";
const viewports = [
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 800 },
];

mkdirSync(outDir, { recursive: true });
for (const name of readdirSync(outDir)) {
  if (name.endsWith(".png")) rmSync(join(outDir, name));
}

const browser = await chromium.launch({ headless: true });

async function settle(page) {
  const toast = page.locator(".toast");
  if ((await toast.count()) > 0) await toast.first().waitFor({ state: "hidden", timeout: 8000 });
  const sheet = page.locator("dialog.sheet[open]");
  if ((await sheet.count()) === 0) return;
  await page.waitForFunction(() => {
    const el = document.querySelector("dialog.sheet[open]");
    if (!(el instanceof HTMLElement)) return true;
    return Number(getComputedStyle(el).opacity) >= 0.99;
  });
}

async function shot(page, viewport, name) {
  await settle(page);
  const file = join(outDir, `${viewport}-${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  console.log(file);
  const dialog = page.locator("dialog[open]");
  if ((await dialog.count()) > 0) {
    const overflows = await dialog.evaluate((el) => el.scrollHeight > el.clientHeight + 8);
    if (!overflows) return;
    await dialog.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    const bottom = join(outDir, `${viewport}-${name}-bottom.png`);
    await page.screenshot({ path: bottom, fullPage: false });
    console.log(bottom);
    await dialog.evaluate((el) => {
      el.scrollTop = 0;
    });
    return;
  }
  const scrolls = await page.evaluate(
    () => document.documentElement.scrollHeight > window.innerHeight + 24,
  );
  if (!scrolls) return;
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const bottom = join(outDir, `${viewport}-${name}-bottom.png`);
  await page.screenshot({ path: bottom, fullPage: false });
  console.log(bottom);
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function longPress(page, locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("habit row not visible");
  await page.mouse.move(box.x + 40, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
}

for (const viewport of viewports) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    serviceWorkers: "block",
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const prefix = viewport.name;

  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Let's build your day" }).waitFor();
  await shot(page, prefix, "01-onboarding");

  await page.getByRole("button", { name: /Full day routine/ }).click();
  await page.locator("dialog[open]").waitFor();
  await page.getByRole("heading", { name: /Full day routine/ }).waitFor();
  await shot(page, prefix, "02-template-preview");
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: /Add my first habit/ }).click();
  await page.getByRole("heading", { name: "New habit" }).waitFor();
  await shot(page, prefix, "03-new-habit");
  await page.getByLabel("Name").fill("Drink water");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: /^Drink water,/ }).waitFor();
  await shot(page, prefix, "04-today-backup-banner");

  await page.getByRole("button", { name: "Not now" }).click();
  await page.getByRole("button", { name: /^Drink water,/ }).click();
  await page.getByText("1/1 done").waitFor();
  await shot(page, prefix, "05-today-ticked");

  await page.getByRole("button", { name: "Previous day" }).click();
  await page.getByRole("button", { name: "Back to today" }).waitFor();
  await shot(page, prefix, "06-previous-day");

  await page.getByRole("button", { name: "Back to today" }).click();
  await page.getByRole("button", { name: "Next day" }).click();
  await page.getByText("This day is in the future").waitFor();
  await shot(page, prefix, "07-future-day");
  await page.getByRole("button", { name: "Back to today" }).click();
  await page.getByRole("button", { name: "Back to today" }).waitFor({ state: "hidden" });
  await page.getByText("1/1 done").waitFor();

  await longPress(page, page.getByRole("button", { name: /^Drink water,/ }));
  await page.getByRole("heading", { name: "Edit habit" }).waitFor();
  await shot(page, prefix, "08-edit-habit");
  await page.getByRole("button", { name: "Delete habit…" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).waitFor();
  await shot(page, prefix, "09-delete-confirm");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("link", { name: "Menu" }).click();
  await page.getByRole("heading", { name: "Menu" }).waitFor();
  await shot(page, prefix, "10-menu");

  await page.getByRole("button", { name: /Add a page from a template/ }).click();
  await page.getByRole("heading", { name: "Add a page from a template" }).waitFor();
  await shot(page, prefix, "11-templates");

  await page.getByRole("button", { name: /Gym/ }).click();
  await page.getByRole("button", { name: /^Add page with \d+ habits?$/ }).click();
  await page.locator("dialog[open]").waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "All", exact: true }).waitFor();
  await page.getByRole("button", { name: /^Warm-up,/ }).waitFor();
  await shot(page, prefix, "12-today-pages");
  await page.getByRole("button", { name: "All", exact: true }).click();
  await shot(page, prefix, "13-today-all");

  await page.getByRole("button", { name: "New habit" }).click();
  await page.getByRole("heading", { name: "New habit" }).waitFor();
  await shot(page, prefix, "14-new-habit-from-all");
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Use dark theme" }).click();
  await page.waitForTimeout(200);
  await shot(page, prefix, "15-today-dark");

  await page.getByRole("button", { name: "Use light theme" }).click();
  await page.goto(`${base}#/new`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "New habit" }).waitFor();
  await shot(page, prefix, "16-new-habit-shortcut");

  await context.close();
}

await browser.close();
console.log("lookbook capture complete");
