/**
 * Opens the built app in Chromium with demo data and screenshots any routes, so a change
 * can be looked at the way a user sees it. Run `npm run build` first.
 *
 *   node scripts/drive.mjs --out /tmp/shots "#/today" "#/menu"
 *   options: --viewport phone|desktop   --theme light|dark   --now 2026-12-09T18:30
 *            --settings '{"look":"simple"}'
 *            --empty (no demo data)     --full (whole page)
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright";
import { preview } from "vite";
import { demoData, writeToIndexedDB } from "./demo-data.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string", default: "test-results/drive" },
    viewport: { type: "string", default: "phone" },
    theme: { type: "string", default: "light" },
    now: { type: "string", default: "2026-12-09T18:30:00" },
    settings: { type: "string", default: "{}" },
    empty: { type: "boolean", default: false },
    full: { type: "boolean", default: false },
  },
});
const device =
  values.viewport === "desktop"
    ? { viewport: { width: 1280, height: 800 } }
    : { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

const server = await preview({ preview: { port: 0 }, logLevel: "error" });
const base = server.resolvedUrls.local[0];
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;
const browser = await chromium.launch({ executablePath });
let problems = 0;
try {
  const context = await browser.newContext({
    ...device,
    serviceWorkers: "block",
    reducedMotion: "reduce",
    colorScheme: values.theme === "dark" ? "dark" : "light",
  });
  const page = await context.newPage();
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    problems += 1;
    console.error("console:", m.text());
  });
  page.on("pageerror", (e) => {
    problems += 1;
    console.error("page error:", e.message);
  });
  await page.clock.install({ time: new Date(values.now) });
  await page.goto(base);
  await page.locator("main:not([aria-busy])").waitFor();
  if (!values.empty) {
    const data = demoData(values.now.slice(0, 10));
    Object.assign(data.settings, JSON.parse(values.settings));
    await page.evaluate(writeToIndexedDB, data);
    await page.reload();
    await page.locator("main:not([aria-busy])").waitFor();
  }
  mkdirSync(values.out, { recursive: true });
  for (const hash of positionals.length ? positionals : ["#/today"]) {
    await page.goto(base + hash);
    await page.waitForTimeout(400);
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (wide > 0) {
      problems += 1;
      console.error(`${hash}: ${wide}px wider than the screen`);
    }
    const name = `${values.viewport}-${values.theme}-${hash.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") || "today"}.png`;
    const file = join(values.out, name);
    if (values.full) {
      // A taller screen, not fullPage: that would turn the touch emulation off.
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width: device.viewport.width, height });
      await page.waitForTimeout(100);
    }
    await page.screenshot({ path: file });
    await page.setViewportSize(device.viewport);
    console.log(file);
  }
} finally {
  await browser.close();
  await server.close();
}
process.exitCode = problems ? 1 : 0;
