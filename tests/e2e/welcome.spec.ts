import { expect, type Page, test } from "@playwright/test";
import { demoData, writeToIndexedDB } from "../../scripts/demo-data.ts";
import { openAt, openDemo, TODAY } from "./helpers.ts";

const day = (page: Page) => page.getByRole("group", { name: "An example day to try" });
/** By role: the day is drawn twice, once on each colour, and only one of the two is there to press. */
const pressed = (page: Page) => day(page).getByRole("button", { pressed: true });

test("an example day fills up by itself, and starts again", async ({ page }) => {
  await openAt(page);
  await expect(day(page)).toContainText("1 of 4 done");
  await page.clock.runFor(3000);
  await expect(day(page)).toContainText("75%3 of 4 done");
  await page.clock.runFor(1500);
  await expect(day(page)).toContainText("4 of 4 done");
  // The full day stays for a moment, then the next one begins.
  await page.clock.runFor(3000);
  await expect(day(page)).toContainText("0 of 4 done");
});

test("one touch stops it: then the day is yours to try", async ({ page }) => {
  await openAt(page);
  await day(page).getByRole("button", { name: "Read" }).click();
  await expect(pressed(page)).toHaveCount(2);
  await expect(day(page)).toContainText("And the day fills up.");
  await page.clock.runFor(10_000);
  await expect(pressed(page)).toHaveCount(2);

  await day(page).getByRole("button", { name: "Walk" }).click();
  await day(page).getByRole("button", { name: "Sleep" }).click();
  await expect(day(page)).toContainText("A full day! Now make it yours.");
  await expect(pressed(page)).toHaveCount(4);

  // It is only an example: nothing of it is kept.
  await page.reload();
  await expect(day(page)).toContainText("1 of 4 done");
  await expect(page.locator(".habit-row")).toHaveCount(0);
});

test("the example day stands still for who asked for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openAt(page);
  await page.clock.runFor(10_000);
  await expect(day(page)).toContainText("1 of 4 done");
  await day(page).getByRole("button", { name: "Walk" }).click();
  await expect(day(page)).toContainText("2 of 4 done");
});

const installButton = (page: Page) => page.getByRole("button", { name: "Install the app" });

test("one press opens the install window of the browser", async ({ page }) => {
  await openAt(page);
  await page.evaluate(() => {
    const offer = Object.assign(new Event("beforeinstallprompt"), {
      prompt: async () => {
        document.title = "asked";
        window.dispatchEvent(new Event("appinstalled"));
      },
    });
    window.dispatchEvent(offer);
  });
  await installButton(page).click();
  await expect(page).toHaveTitle("asked");
  await expect(page.getByText("Installed. Open it from your home screen")).toBeVisible();
  await expect(installButton(page)).toHaveCount(0);
});

for (const [browser, userAgent, step] of [
  ["Android", "Mozilla/5.0 (Linux; Android 16) Chrome/158.0 Mobile Safari/537.36", "Add to Home"],
  [
    "Edge",
    "Mozilla/5.0 (Windows NT 10.0) Chrome/157.0 Safari/537.36 Edg/157.0",
    "this site as an app",
  ],
  ["Chrome", "Mozilla/5.0 (Windows NT 10.0) Chrome/157.0 Safari/537.36", "Install page as app"],
  [
    "Firefox",
    "Mozilla/5.0 (Windows NT 10.0; rv:162.0) Gecko/20100101 Firefox/162.0",
    "Open this page in",
  ],
  ["Safari on a Mac", "Mozilla/5.0 (Macintosh) Version/26.0 Safari/605.1.15", "Add to Dock"],
  ["iPhone", "Mozilla/5.0 (iPhone) Version/26.0 Mobile Safari/604.1", "Add to Home Screen"],
] as const)
  test.describe(`where a page cannot install itself, ${browser}`, () => {
    test.use({ userAgent });
    test("the button shows the steps", async ({ page }) => {
      await page.addInitScript((ios) => {
        Object.defineProperty(navigator, "install", { value: undefined });
        if (ios) Object.defineProperty(navigator, "standalone", { value: false });
      }, browser === "iPhone");
      await openAt(page);
      await expect(page.getByRole("listitem").filter({ hasText: step })).toHaveCount(0);
      await installButton(page).click();
      await expect(page.getByRole("listitem").filter({ hasText: step })).toBeVisible();
    });
  });

test("the first page says how to install, and that nothing leaves the device", async ({ page }) => {
  await openAt(page);
  await expect(page.getByRole("heading", { name: "Keep it one tap away" })).toBeVisible();
  await expect(page.getByText("Everything stays on this device")).toBeVisible();
  await expect(installButton(page)).toBeVisible();
  // One film, and no pictures.
  await expect(page.locator("main img")).toHaveCount(0);
});

test("the film is part of the app: a film, its words, and any part of it", async ({ page }) => {
  await openAt(page);
  const film = await page.request.get("./film/habit-tracker.mp4", {
    headers: { range: "bytes=0-99" },
  });
  expect(film.status()).toBe(206);
  expect(film.headers()["content-type"]).toBe("video/mp4");
  expect(await (await page.request.get("./film/habit-tracker.vtt")).text()).toMatch(/^WEBVTT/);

  // The browser of the tests may not know this kind of film. Then the page goes on without it.
  const plays = await page.evaluate(() =>
    document.createElement("video").canPlayType('video/mp4; codecs="avc1.640020, mp4a.40.2"'),
  );
  const heading = page.getByRole("heading", { name: "See it in one minute" });
  await expect(heading).toHaveCount(plays ? 1 : 0);
});

test("without internet the film is left out, and the rest is there", async ({ page }) => {
  await page.route("**/film/*.mp4*", (route) => route.abort());
  await openAt(page);
  await expect(page.getByRole("heading", { name: "Keep it one tap away" })).toBeVisible();
  await expect(page.locator("video")).toHaveCount(0);
});

test("who has archived every page sees no film again, only the way on", async ({ page }) => {
  await openAt(page);
  const data = demoData(TODAY);
  for (const p of data.pages) p.archivedAt = "2026-12-08";
  await page.evaluate(writeToIndexedDB, data);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Let's build your day" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Keep it one tap away" })).toHaveCount(0);
});

test("whoever has habits does not fetch the first page", async ({ page }) => {
  const files: string[] = [];
  await openDemo(page);
  page.on("request", (r) => files.push(r.url()));
  for (const [hash, file] of [
    ["month", "Grid"],
    ["stats", "Stats"],
    ["stats/habit/coffee", "HabitStats"],
    ["compare/week/week-1", "Compare"],
  ]) {
    const fetched = page.waitForEvent("requestfinished", (r) => r.url().includes(`/${file}-`));
    await page.goto(`./#/${hash}`);
    await fetched;
    await page.locator("main:not([aria-busy]) h1").waitFor();
  }
  expect(files.some((f) => f.includes("/Compare-"))).toBe(true);
  expect(files.filter((f) => /Onboarding|film/.test(f))).toEqual([]);
});
