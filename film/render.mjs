/**
 * Makes the film from the built app: `npm run film` (needs ffmpeg). A browser shows the stage, the
 * stage shows the real app in frames, and every picture is taken at an exact time, so nothing ever
 * drops. Scenes are made side by side and joined.
 *
 *   node film/render.mjs                 everything, into public/film/
 *   node film/render.mjs --stills 3      three pictures of each scene, to look at, into film/work/
 *   node film/render.mjs --only week,add only these scenes
 */
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { chromium } from "playwright";
import { preview } from "vite";
import { writeToIndexedDB } from "../scripts/demo-data.ts";
import { showcaseData } from "../scripts/showcase-data.ts";
import { music } from "./music.mjs";
import { FPS, LENGTH, NOW, SCENES, SIZE } from "./storyboard.mjs";

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? null : process.argv[i + 1];
};
const STILLS = Number(arg("stills") ?? 0);
const ONLY = arg("only")?.split(",");
const WORK = "film/work";
const OUT = "public/film";
/** The moment that stands for the film: seconds from its start. */
const POSTER = 10.6;
const TODAY = NOW.slice(0, 10);

const server = await preview({ preview: { port: 0 }, logLevel: "error" });
const base = server.resolvedUrls.local[0];
const NO_MOUSE =
  "primaryHoverType=1,availableHoverTypes=1,primaryPointerType=2,availablePointerTypes=2";
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH || undefined,
  args: [`--blink-settings=${NO_MOUSE}`],
});
const TYPES = { html: "text/html", js: "text/javascript", mjs: "text/javascript", css: "text/css" };

/** The two years, with more of today done. */
function dataWith(more) {
  const data = showcaseData(TODAY);
  const done = new Set(data.entries.filter((e) => e.date === TODAY).map((e) => e.habitId));
  for (const h of data.habits) {
    const wanted = more === "all" ? h.archivedAt === null : more?.includes(h.id);
    if (!wanted || done.has(h.id)) continue;
    const count = h.plan.at(-1).doses;
    const doneAt = Array.from({ length: count }, () => new Date(NOW).toISOString());
    data.entries.push({
      habitId: h.id,
      date: TODAY,
      count,
      skipped: false,
      doneAt,
      updatedAt: NOW,
    });
  }
  data.meta = { backupNudgeDismissedAt: NOW, backupReminderAt: NOW, holdTipSeen: true };
  return data;
}

async function stage() {
  const context = await browser.newContext({
    viewport: SIZE,
    serviceWorkers: "block",
    timezoneId: process.env.TZ || "UTC",
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error("  in the page:", e.message));
  const styles = readFileSync("dist/index.html", "utf8").match(/<link rel="stylesheet"[^>]*>/g);
  await page.route("**/__film/*", (route) => {
    const file = new URL(route.request().url()).pathname.split("/").at(-1);
    const body = readFileSync(`film/${file}`, "utf8").replace(
      "<!-- APP STYLES -->",
      styles.join(""),
    );
    return route.fulfill({ body, contentType: TYPES[file.split(".").at(-1)] });
  });
  await page.clock.install({ time: new Date(NOW) });
  // The app once by itself: it makes its database, and tells the stage its colours.
  await page.goto(base);
  await page.locator("main:not([aria-busy])").waitFor();
  const colors = await page.evaluate(() => document.documentElement.getAttribute("style"));
  return { page, colors };
}

/** Lets the app work, on its own clock, until nothing on any screen is still being fetched. */
async function settle(page) {
  for (let quiet = 0, i = 0; quiet < 5; i++) {
    if (i > 400) throw new Error("The app does not come to rest.");
    await page.clock.runFor(50);
    await page.waitForTimeout(20);
    const busy = await page.evaluate(() =>
      [...window.stage.devices.values()].some(({ frame }) => {
        const doc = frame.contentDocument;
        return !doc.querySelector("main h1, main .habit-row") || doc.querySelector("[aria-busy]");
      }),
    );
    quiet = busy ? 0 : quiet + 1;
  }
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/** Everything a scene needs: its own devices, and the phone that leaves as it begins. */
async function open(index) {
  const { page, colors } = await stage();
  await page.goto(`${base}__film/stage.html`);
  await page.waitForFunction(() => window.stage);
  await page.evaluate((c) => {
    document.documentElement.style.cssText = c;
  }, colors);
  const add = async (name, hash, { data, settings, ...options } = {}) => {
    const all = { ...dataWith(data), settings: settings ?? { theme: "light" } };
    await page.evaluate(writeToIndexedDB, all);
    await page.evaluate(
      ([n, o, u]) => window.stage.load(n, o, u),
      [name, options, `${base}${hash}`],
    );
    await settle(page);
  };
  for (const scene of SCENES.slice(Math.max(0, index - 1), index + 1)) {
    if (scene.name === "hook") continue;
    if (scene.name === "screens") {
      const dark = { data: scene.data, settings: { theme: "dark" } };
      await add("desktop", "#/today", { ...dark, width: 1280, height: 800 });
      await add("tablet", "#/stats", { ...dark, width: 820, height: 1100 });
      await add("small", "#/week", dark);
    } else await add(scene.name, scene.hash, { data: scene.data, home: scene.name === "install" });
    await page.evaluate((n) => window.stage.prepare(n), scene.name);
  }
  return page;
}

const cutOf = (index) => `${WORK}/${String(index).padStart(2, "0")}-${SCENES[index].name}.mp4`;

async function shoot(index) {
  const scene = SCENES[index];
  const page = await open(index);
  const cdp = await page.context().newCDPSession(page);
  const picture = async () => {
    const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 97 });
    return Buffer.from(data, "base64");
  };
  let ms = 0;
  const step = async (name, t, to) => {
    if (await page.evaluate(([n, at]) => window.stage.act(n, at), [name, t]))
      await page.waitForTimeout(150);
    await page.clock.runFor(Math.round(to) - ms);
    ms = Math.round(to);
  };
  // The phone before is as its scene left it.
  const before = SCENES[index - 1];
  if (before?.does)
    for (let f = 0; f < before.length * 20; f++) {
      await step(before.name, f / 20, (f * 1000) / 20);
      await page.evaluate((T) => window.stage.draw(T), before.start + f / 20);
    }
  ms = 0;
  const frames = scene.length * FPS;
  const wanted = new Set(
    Array.from({ length: STILLS }, (_, i) => Math.round(((i + 0.75) / STILLS) * (frames - 1))),
  );
  const encoder = STILLS
    ? null
    : spawn(
        "ffmpeg",
        `-y -loglevel error -f image2pipe -c:v mjpeg -r ${FPS} -i - -c:v libx264 -preset veryfast -crf 8 -pix_fmt yuv420p ${cutOf(index)}`.split(
          " ",
        ),
        { stdio: ["pipe", "inherit", "inherit"] },
      );
  for (let f = 0; f < frames; f++) {
    const t = f / FPS;
    await step(scene.name, t, (f * 1000) / FPS);
    await page.evaluate((T) => window.stage.draw(T), scene.start + t);
    if (STILLS && !wanted.has(f)) continue;
    const jpeg = await picture();
    if (encoder) {
      if (!encoder.stdin.write(jpeg)) await new Promise((r) => encoder.stdin.once("drain", r));
    } else
      writeFileSync(
        `${WORK}/${String(index).padStart(2, "0")}-${scene.name}-${String(f).padStart(3, "0")}.jpg`,
        jpeg,
      );
  }
  if (encoder) {
    encoder.stdin.end();
    const code = await new Promise((r) => encoder.once("close", r));
    if (code) throw new Error(`ffmpeg stopped with ${code}`);
  }
  await page.context().close();
  console.log(`${scene.name}: ${frames} frames`);
}

mkdirSync(WORK, { recursive: true });
mkdirSync(OUT, { recursive: true });
try {
  const queue = SCENES.map((_, i) => i).filter((i) => !ONLY || ONLY.includes(SCENES[i].name));
  // The longest first, so that no one is left alone with it at the end.
  queue.sort((a, b) => SCENES[b].beats - SCENES[a].beats);
  const work = async () => {
    for (let i = queue.shift(); i !== undefined; i = queue.shift()) await shoot(i);
  };
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, work));
} finally {
  await browser.close();
  await server.close();
}
if (!STILLS && !ONLY) finish();

function finish() {
  const run = (line) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...line.split(" ")]);
  writeFileSync(
    `${WORK}/cuts.txt`,
    SCENES.map((_, i) => `file '${cutOf(i).split("/").at(-1)}'`).join("\n"),
  );
  writeFileSync(`${WORK}/music.wav`, music());
  run(`-f concat -safe 0 -i ${WORK}/cuts.txt -c copy ${WORK}/silent.mp4`);
  // What a player shows before it plays: a full scene, in place of the very first frame.
  run(`-ss ${POSTER} -i ${WORK}/silent.mp4 -frames:v 1 -q:v 2 ${WORK}/poster.jpg`);
  run(
    `-i ${WORK}/silent.mp4 -i ${WORK}/poster.jpg -i ${WORK}/music.wav -filter_complex [0][1]overlay=enable='eq(n,0)'[v] -map [v] -map 2:a -c:v libx264 -preset slow -crf 24 -profile:v high -pix_fmt yuv420p -c:a aac -b:a 128k -t ${LENGTH} -movflags +faststart ${OUT}/habit-tracker.mp4`,
  );
  // A README cannot play a film that lies in the repository, but it can show a moving picture.
  run(
    `-i ${OUT}/habit-tracker.mp4 -an -vf fps=12,scale=480:-2:flags=lanczos -c:v libwebp_anim -q:v 55 -compression_level 5 -loop 0 film/habit-tracker.webp`,
  );
  const clock = (s) =>
    `00:${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(3).padStart(6, "0")}`;
  const cues = SCENES.flatMap((s) =>
    s.captions.map((c) => [s.start + c.at, s.start + (c.to ?? s.length), c.text]),
  );
  const said = [
    [0, 2.4, "Your day fills up as you do it."],
    [2.6, 4, "Habit Tracker"],
    ...cues,
    [
      LENGTH - 3,
      LENGTH,
      "Your day, filled. Free. No account. No ads. withrvr.github.io/habbit-tracking",
    ],
  ];
  writeFileSync(
    `${OUT}/habit-tracker.vtt`,
    `WEBVTT\n\n${said.map(([a, b, text]) => `${clock(a)} --> ${clock(b)}\n${text}\n`).join("\n")}`,
  );
  rmSync(`${WORK}/cuts.txt`);
}
