/**
 * Lighthouse on the main screens of the built app, on a phone and a desktop, with demo data.
 * Fails below the targets of docs/ARCHITECTURE.md section 11.
 *
 *   npm run build && npm install --no-save lighthouse@13.9.1 && node scripts/lighthouse.mjs
 *
 * Lighthouse is not a dependency: nothing else needs it, and it brings a hundred packages.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { preview } from "vite";
import { demoData, writeToIndexedDB } from "./demo-data.ts";

const { default: lighthouse } = await import("lighthouse");
const { default: desktop } = await import("lighthouse/core/config/desktop-config.js");

const TARGETS = { performance: 95, accessibility: 95, "best-practices": 100 };
const SCREENS = ["today", "month", "stats", "menu"];
const PORT = 9333;

const server = await preview({ preview: { port: 0 }, logLevel: "error" });
const base = server.resolvedUrls.local[0];
const profile = mkdtempSync(join(tmpdir(), "lighthouse-"));
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;
const context = await chromium.launchPersistentContext(profile, {
  ...(executablePath ? { executablePath } : { channel: "chromium" }),
  args: [`--remote-debugging-port=${PORT}`],
});

async function scores(hash, config) {
  const flags = {
    port: PORT,
    logLevel: "error",
    onlyCategories: Object.keys(TARGETS),
  };
  const { lhr } = await lighthouse(`${base}#/${hash}`, flags, config);
  return Object.entries(TARGETS).map(([id, target]) => {
    const score = Math.round((lhr.categories[id].score ?? 0) * 100);
    return { id, score, ok: score >= target };
  });
}

let failed = false;
try {
  const page = await context.newPage();
  await page.goto(base);
  await page.locator("main:not([aria-busy])").waitFor();
  await page.evaluate(writeToIndexedDB, demoData(new Date().toISOString().slice(0, 10)));
  // Lighthouse clears the caches before it measures, and leaves the habits. An open tab would keep
  // the service worker alive, and every file would come from there in no time.
  await page.goto("about:blank");
  for (const [device, config] of [
    ["phone", undefined],
    ["desktop", desktop],
  ])
    for (const hash of SCREENS) {
      let list = await scores(hash, config);
      // The speed of a shared machine varies: measure once more before calling it slow.
      if (list.some((s) => !s.ok)) list = await scores(hash, config);
      failed ||= list.some((s) => !s.ok);
      const words = list.map((s) => `${s.id} ${s.score}${s.ok ? "" : " (too low)"}`);
      console.log(`${device}, ${hash}: ${words.join(", ")}`);
    }
} finally {
  await context.close();
  await server.close();
  rmSync(profile, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
