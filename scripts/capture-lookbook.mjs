/**
 * Writes lookbook/{mobile,tablet,desktop}.pdf: every screen of the built app with demo data.
 *
 *   npm run build && node scripts/capture-lookbook.mjs
 *
 * Add a scene below when a version adds a screen.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { preview } from "vite";
import { demoData, writeToIndexedDB } from "./demo-data.ts";

const NOW = "2026-12-09T18:30:00";
const OUT = "lookbook";
const DEVICES = [
  { pdf: "mobile.pdf", width: 390, height: 844, touch: true },
  { pdf: "tablet.pdf", width: 768, height: 1024, touch: true },
  { pdf: "desktop.pdf", width: 1280, height: 800, touch: false },
];

const button = (page, name) => page.getByRole("button", { name, exact: true });
const menuOf = (page, name) =>
  page.locator(".habit-row", { hasText: name }).click({ button: "right" });

/** [title, route, steps, options]. Steps run after the route has opened. */
const SCENES = [
  ["First launch", "#/today", null, { empty: true }],
  ["Today", "#/today"],
  ["All pages", "#/today", (p) => button(p, "All").click()],
  ["Another day", "#/day/2026-12-06"],
  ["Add", "#/today", (p) => button(p, "Add a habit, section or page").click()],
  ["New habit", "#/new"],
  ["Habit menu", "#/today", (p) => menuOf(p, "Black coffee")],
  [
    "Edit a habit",
    "#/today",
    async (p) => {
      await menuOf(p, "Black coffee");
      await button(p, "Edit").click();
    },
  ],
  [
    "Times, doses and goals",
    "#/new",
    async (p) => {
      await button(p, "Range").click();
      await p.getByText("More: times a day, goal, points").click();
      await button(p, "More: Times a day").click();
      await button(p, "Weekly").click();
      await p.getByText("A time for each").click();
      await p.getByText("A time for each").evaluate((el) => el.scrollIntoView({ block: "center" }));
    },
  ],
  [
    "Streak history",
    "#/today",
    async (p) => {
      await menuOf(p, "Black coffee");
      await button(p, "Streak history").click();
    },
  ],
  [
    "New section at a habit",
    "#/today",
    async (p) => {
      await menuOf(p, "Black coffee");
      await button(p, "Start a new section here").click();
    },
  ],
  ["Go to a date", "#/today", (p) => button(p, /^Choose a date/).click()],
  ["Week", "#/week"],
  ["Month", "#/month"],
  [
    "One day of a habit",
    "#/week",
    (p) => button(p, /^Wake, Mon, 7 Dec/).click({ button: "right" }),
  ],
  ["Stats", "#/stats"],
  ["Habit page", "#/stats/habit/coffee"],
  ["Compare", "#/compare/week/week-1"],
  ["Notes", "#/notes"],
  [
    "Write a note",
    "#/today",
    (p) => p.getByRole("region", { name: "Notes for this day" }).locator(".note").click(),
  ],
  ["Pages and archive", "#/pages"],
  ["Parts of the day", "#/parts"],
  ["Templates", "#/templates"],
  ["Menu", "#/menu"],
  ["Settings", "#/settings"],
  ["Backup and data", "#/backup"],
  ["Print a sheet", "#/print/month?page=daily"],
  ["Share a picture", "#/share/summary/month"],
  ["Notifications", "#/notifications"],
  ["Morning brief", "#/report/morning"],
  ["End-of-day report", "#/report/eod"],
  ["Today, dark", "#/today", null, { dark: true }],
  ["Today, simple look", "#/today", null, { settings: { look: "simple" } }],
  ["Week, simple look", "#/week", null, { settings: { look: "simple", accent: "teal" } }],
];

const server = await preview({ preview: { port: 0 }, logLevel: "error" });
const base = server.resolvedUrls.local[0];
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;
const browser = await chromium.launch({ executablePath });

async function open(device, { empty = false, dark = false, settings = {} } = {}) {
  const context = await browser.newContext({
    viewport: { width: device.width, height: device.height },
    hasTouch: device.touch,
    isMobile: device.touch,
    serviceWorkers: "block",
    reducedMotion: "reduce",
    colorScheme: dark ? "dark" : "light",
  });
  const page = await context.newPage();
  await page.clock.install({ time: new Date(NOW) });
  await page.goto(base);
  await page.locator("main:not([aria-busy])").waitFor();
  if (!empty) await page.evaluate(writeToIndexedDB, { ...demoData(NOW.slice(0, 10)), settings });
  return page;
}

async function capture(device) {
  const shots = [];
  for (const [title, route, steps, options] of SCENES) {
    const page = await open(device, options);
    await page.goto(base + route);
    await page.reload();
    await page.locator("main:not([aria-busy])").waitFor();
    await steps?.(page);
    await page.waitForTimeout(400);
    const image = await page.screenshot({ type: "jpeg", quality: 85 });
    shots.push({ title, data: image.toString("base64") });
    await page.context().close();
  }
  const { width, height, pdf } = device;
  const sheet = await browser.newPage();
  await sheet.setContent(`<!doctype html><style>
    @page { size: ${width}px ${height + 40}px; margin: 0 }
    body { margin: 0; font: 600 16px/40px system-ui; text-align: center }
    section { break-after: page } img { display: block; width: ${width}px; height: ${height}px }
  </style>${shots
    .map((s) => `<section>${s.title}<img src="data:image/jpeg;base64,${s.data}"></section>`)
    .join("")}`);
  writeFileSync(
    `${OUT}/${pdf}`,
    await sheet.pdf({ width: `${width}px`, height: `${height + 40}px`, printBackground: true }),
  );
  console.log(`${OUT}/${pdf}: ${shots.length} screens`);
}

try {
  mkdirSync(OUT, { recursive: true });
  await Promise.all(DEVICES.map(capture));
} finally {
  await browser.close();
  await server.close();
}
