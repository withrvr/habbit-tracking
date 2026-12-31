/**
 * Takes a picture of every screen of the built app with demo data: `design/`, for each device in
 * light and in dark; `public/screenshots`, a few of them for the install dialog of the browser; and
 * `public/link-preview.jpg`, from `design/link-preview.html`.
 *
 *   npm run build && npm run design [-- name of a screen …]
 *
 * With names (today, week, link-preview, …) only those are taken again. Add a scene when a version adds a screen.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { preview } from "vite";
import { demoData, writeToIndexedDB } from "./demo-data.ts";

const NOW = "2026-12-09T18:30:00";
const OUT = process.env.DESIGN_OUT || "design";
const DEVICES = {
  phone: { width: 390, height: 844, touch: true, scale: 2 },
  tablet: { width: 768, height: 1024, touch: true, scale: 1 },
  desktop: { width: 1280, height: 800, touch: false, scale: 1 },
};
const THEMES = ["light", "dark"];
const only = process.argv.slice(2);

const button = (page, name) => page.getByRole("button", { name, exact: true });
const menuOf = (page, name) =>
  page.locator(".habit-row", { hasText: name }).click({ button: "right" });

/** [name, route, steps, options]. Steps run after the route has opened. */
const SCENES = [
  ["welcome", "#/today", null, { empty: true }],
  ["today", "#/today"],
  ["all-pages", "#/today", (p) => button(p, "All").click()],
  ["another-day", "#/day/2026-12-06"],
  ["add", "#/today", (p) => button(p, "Add a habit, section or page").click()],
  ["new-habit", "#/new"],
  ["habit-menu", "#/today", (p) => menuOf(p, "Black coffee")],
  [
    "edit-habit",
    "#/today",
    async (p) => {
      await menuOf(p, "Black coffee");
      await button(p, "Edit").click();
    },
  ],
  [
    "times-and-goals",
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
    "streaks",
    "#/today",
    async (p) => {
      await menuOf(p, "Black coffee");
      await button(p, "Streak history").click();
    },
  ],
  [
    "new-section",
    "#/today",
    async (p) => {
      await menuOf(p, "Black coffee");
      await button(p, "Start a new section here").click();
    },
  ],
  ["calendar", "#/today", (p) => button(p, /^Choose a date/).click()],
  ["week", "#/week"],
  ["month", "#/month"],
  ["one-day", "#/week", (p) => button(p, /^Wake, Mon, 7 Dec/).click({ button: "right" })],
  ["stats", "#/stats"],
  ["habit", "#/stats/habit/coffee"],
  ["compare", "#/compare/week/week-1"],
  ["notes", "#/notes"],
  [
    "write-note",
    "#/today",
    (p) => p.getByRole("region", { name: "Notes for this day" }).locator(".note").click(),
  ],
  ["pages", "#/pages"],
  ["parts", "#/parts"],
  ["templates", "#/templates"],
  ["menu", "#/menu"],
  ["settings", "#/settings"],
  ["backup", "#/backup"],
  ["print", "#/print/month?page=daily"],
  ["share", "#/share/summary/month"],
  ["notifications", "#/notifications"],
  ["morning-brief", "#/report/morning"],
  ["end-of-day", "#/report/eod"],
  [
    "shortcuts",
    "#/menu",
    async (p) => {
      await p.waitForTimeout(700);
      await p.keyboard.press("?");
    },
  ],
];

/** The demo with a morning of ticks, at half past six in the evening. */
function someDone() {
  const data = demoData(NOW.slice(0, 10));
  for (const [habitId, time] of [
    ["wake", "06:04"],
    ["coffee", "07:10"],
    ["vitamins", "08:20"],
    ["news", "08:45"],
  ])
    data.entries.push({
      habitId,
      date: NOW.slice(0, 10),
      count: 1,
      skipped: false,
      doneAt: [new Date(`${NOW.slice(0, 11)}${time}`).toISOString()],
      updatedAt: NOW,
    });
  return data;
}
/** No question about backups in the way. */
const META = { backupNudgeDismissedAt: NOW, backupReminderAt: NOW, holdTipSeen: true };

/** [file, route, device, options, steps]. The sizes are in the manifest too. */
const SCREENSHOTS = [
  ["phone-today", "#/today", "phone"],
  ["phone-week", "#/week", "phone"],
  ["phone-stats", "#/stats", "phone"],
  ["desktop-today", "#/today", "desktop"],
  ["desktop-month", "#/month", "desktop"],
];

const server = await preview({ preview: { port: 0 }, logLevel: "error" });
const base = server.resolvedUrls.local[0];
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;
const browser = await chromium.launch({ executablePath });
// Emulating a phone does not take the mouse away, and with one the rows have more buttons.
const NO_MOUSE =
  "primaryHoverType=1,availableHoverTypes=1,primaryPointerType=2,availablePointerTypes=2";
const touchBrowser = await chromium.launch({
  executablePath,
  args: [`--blink-settings=${NO_MOUSE}`],
});

async function open({ width, height, scale, touch }, { empty, dark, settings } = {}) {
  const context = await (touch ? touchBrowser : browser).newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    hasTouch: touch,
    isMobile: touch,
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.clock.install({ time: new Date(NOW) });
  await page.goto(base);
  await page.locator("main:not([aria-busy])").waitFor();
  await page.evaluate(writeToIndexedDB, {
    ...(empty ? {} : { ...someDone(), meta: META }),
    settings: { ...settings, ...(dark && { theme: "dark" }) },
  });
  return page;
}

/** The whole page, however long, or what a sheet covers. */
async function shoot(page, route, steps, options) {
  await page.goto(base + route);
  await page.reload();
  await page.locator("main:not([aria-busy])").waitFor();
  await steps?.(page);
  await page.waitForTimeout(400);
  return page.screenshot(options);
}

/** As WebP, a quarter of the size of a PNG. The browser can do it. */
async function toWebp(page, png) {
  const data = await page.evaluate(
    async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [image.width, image.height];
      canvas.getContext("2d").drawImage(image, 0, 0);
      return canvas.toDataURL("image/webp", 0.82).split(",")[1];
    },
    `data:image/png;base64,${png.toString("base64")}`,
  );
  return Buffer.from(data, "base64");
}

async function screenshots() {
  mkdirSync("public/screenshots", { recursive: true });
  for (const [name, route, device, options, steps] of SCREENSHOTS) {
    const page = await open(DEVICES[device], options);
    const image = await shoot(page, route, steps, { type: "jpeg", quality: 85 });
    writeFileSync(`public/screenshots/${name}.jpg`, image);
    await page.context().close();
  }
}

/** The picture of a shared link: 1200 × 630, and small enough for WhatsApp to show it. */
async function linkPreview() {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(new URL("../design/link-preview.html", import.meta.url).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "public/link-preview.jpg", type: "jpeg", quality: 85 });
  await page.close();
}

async function capture(device, theme) {
  const folder = `${OUT}/${device}/${theme}`;
  mkdirSync(folder, { recursive: true });
  const blank = await browser.newPage();
  const scenes = SCENES.filter(([name]) => only.length === 0 || only.includes(name));
  for (const [name, route, steps, options] of scenes) {
    const page = await open(DEVICES[device], { ...options, dark: theme === "dark" });
    const sheet = () => page.locator("dialog[open]").count();
    const first = await shoot(page, route, steps);
    await page.evaluate(() => {
      const root = document.documentElement;
      root.style.setProperty("--full", `${Math.max(root.scrollHeight, innerHeight)}px`);
    });
    // A bar that floats would hide a part of a long page: it goes to the end of it.
    const png = (await sheet())
      ? first
      : await page.screenshot({
          fullPage: true,
          style:
            ".tabbar:not(.panel *){position:absolute!important;top:calc(var(--full) - 78px);bottom:auto!important}.panel{position:absolute!important;height:var(--full)}",
        });
    writeFileSync(`${folder}/${name}.webp`, await toWebp(blank, png));
    await page.context().close();
  }
  await blank.close();
  console.log(`${folder}: ${scenes.length} screens`);
}

try {
  const jobs = Object.keys(DEVICES).flatMap((d) => THEMES.map((t) => () => capture(d, t)));
  if (only.length === 0) jobs.push(screenshots);
  // Four at a time: a page that waits for the processor is photographed half drawn.
  const next = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) await job();
  };
  await Promise.all([next(), next(), next(), next()]);
  // Last: it shows the picture of Today.
  if (only.length === 0 || only.includes("link-preview")) await linkPreview();
} finally {
  await Promise.all([browser.close(), touchBrowser.close()]);
  await server.close();
}
