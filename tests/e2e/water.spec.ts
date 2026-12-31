import { expect, type Page, test } from "@playwright/test";
import { openDemo, row } from "./helpers.ts";

const go = async (page: Page, hash: string, shown: string) => {
  await page.goto(`./#/${hash}`);
  await page.locator(shown).first().waitFor();
};

/** A day that is mostly done, so that the edge runs through the words of the panel. */
const mostlyDone = async (page: Page, settings: object = {}) => {
  await openDemo(page, (data) => {
    data.settings = { theme: "dark", ...settings };
  });
  for (const name of ["Black coffee", "Walk 30 minutes", "Vitamins", "News & article", "Sleep"])
    await row(page, name).click();
};

test("words on what is full stay where they are, and none shows through from below", async ({
  page,
}) => {
  await mostlyDone(page);
  for (const [hash, shown] of [
    ["today", ".habit-row"],
    ["week", ".week-days .fill"],
    ["month", ".month-days .fill"],
    ["stats", ".big-bar .fill"],
    ["report/eod", ".big-bar .fill"],
    ["settings", ".preview .fill"],
  ] as const) {
    await go(page, hash, shown);
    const found = await page.evaluate(() => {
      const wrong: string[] = [];
      let compared = 0;
      for (const fill of document.querySelectorAll(".fill")) {
        const below = [...(fill.querySelectorAll(":scope > .fill-in *") ?? [])];
        const above = [...(fill.querySelectorAll(":scope > .water > .fill-in *") ?? [])];
        if (below.length !== above.length) wrong.push("not the same things on both parts");
        below.forEach((el, i) => {
          // Lifted, it would lie on the full part in the colour for the empty one.
          if (getComputedStyle(el).zIndex !== "auto") wrong.push(`lifted: ${el.className}`);
          const [a, b] = [el.getBoundingClientRect(), above[i]?.getBoundingClientRect()];
          if (!b || Math.abs(a.left - b.left) > 1 || Math.abs(a.top - b.top) > 1)
            wrong.push(`moved: ${el.textContent}`);
          compared++;
        });
      }
      return { wrong, compared };
    });
    expect(found.wrong, hash).toEqual([]);
    expect(found.compared, hash).toBeGreaterThan(0);
  }
});

test("the words of the panel have one strong colour, and a dot goes to the one pointed at", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "there is no panel on a phone");
  await mostlyDone(page);
  const nav = page.locator(".panel .tabbar").first();
  const link = (name: string) => nav.getByRole("link", { name, exact: true });
  /** How far the middle of the dot is from the middle of a word, once it has arrived. */
  const off = (name: string) =>
    link(name).evaluate((a) => {
      const box = a.parentElement?.getBoundingClientRect();
      const dot = getComputedStyle(a.parentElement as Element, "::before");
      const word = a.getBoundingClientRect();
      const y = new DOMMatrix(dot.transform).f + Number.parseFloat(dot.height) / 2;
      return Math.round(Math.abs((box?.top ?? 0) + y - (word.top + word.height / 2)));
    });
  const colors = () =>
    nav.locator("a").evaluateAll((all) => [...new Set(all.map((a) => getComputedStyle(a).color))]);
  await expect.poll(() => off("Today")).toBe(0);
  expect(await colors()).toEqual(["rgb(245, 245, 242)"]);
  await link("Notes").hover();
  await expect.poll(() => off("Notes")).toBe(0);
  expect(await colors()).toEqual(["rgb(245, 245, 242)"]);
  await page.mouse.move(900, 400);
  await expect.poll(() => off("Today")).toBe(0);
  await link("Stats").click();
  await page.mouse.move(900, 400);
  await expect.poll(() => off("Stats")).toBe(0);
  // Every word begins at the same place, whichever is chosen.
  const lefts = await nav
    .locator("a")
    .evaluateAll((all) => [...new Set(all.map((a) => a.getBoundingClientRect().left))]);
  expect(lefts).toHaveLength(1);
});

const moving = (page: Page) =>
  page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((a) => /^(water|column)/.test((a as CSSAnimation).animationName)).length,
  );

test("the water moves, stands still for who asks for it, and can be switched off", async ({
  page,
}) => {
  await mostlyDone(page);
  await go(page, "stats", ".big-bar .fill");
  await expect(page.locator(".column-water").first()).toBeAttached();
  expect(await moving(page)).toBeGreaterThan(3);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await moving(page)).toBe(0);
  await page.emulateMedia({ reducedMotion: null });

  await go(page, "settings", ".preview .fill");
  const water = page.getByRole("switch", { name: /^Moving water/ });
  await expect(water).toBeChecked();
  await water.click();
  await expect(water).not.toBeChecked();
  expect(await moving(page)).toBe(0);
  // Kept, and the charts have straight tops again.
  await page.reload();
  await go(page, "stats", ".big-bar .fill");
  await expect(page.locator(".column").first()).toBeAttached();
  await expect(page.locator(".column-water")).toHaveCount(0);
  expect(await moving(page)).toBe(0);
});

for (const water of [true, false])
  test(`empty shows nothing full and done shows nothing empty, water ${water ? "on" : "off"}`, async ({
    page,
  }) => {
    await openDemo(page, (data) => {
      data.settings = { water };
      data.entries = [];
      data.habits = data.habits.filter((h) => h.id === "walk");
    });
    // Only the full part counts: not what is on it, nor the half pixels at the edge of the block.
    await page.addStyleTag({ content: ".fill-in { visibility: hidden }" });
    const seen = async () => {
      const shot = await page.locator(".fill").first().screenshot({ animations: "allow" });
      return page.evaluate(async (data) => {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        const canvas = new OffscreenCanvas(image.width, image.height);
        const ctx = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D;
        ctx.drawImage(image, 0, 0);
        const { data: px } = ctx.getImageData(4, 4, image.width - 8, image.height - 8);
        const colors = new Set<string>();
        for (let i = 0; i < px.length; i += 4) colors.add(`${px[i]},${px[i + 1]},${px[i + 2]}`);
        return [...colors];
      }, shot.toString("base64"));
    };
    expect(await seen()).toEqual(["238,238,235"]);
    await page.locator(".habit-row").first().click();
    await expect.poll(seen).toEqual(["255,210,63"]);
  });
