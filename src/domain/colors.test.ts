import { describe, expect, it } from "vitest";
import {
  carryOldAccent,
  contrast,
  isHex,
  mix,
  palette,
  readableBackground,
  THEME_COLORS,
  type ThemeName,
  textOn,
} from "./colors";
import { ACCENTS, BACKGROUNDS, isFaint } from "./palettes";

const THEMES: ThemeName[] = ["light", "dark"];
/** Every eighth step of red, green and blue: 4913 colours. */
const STEPS = [0, 16, 32, 48, 64, 80, 96, 112, 128, 144, 160, 176, 192, 208, 224, 240, 255];
const two = (n: number) => n.toString(16).padStart(2, "0");
const EVERYWHERE = STEPS.flatMap((r) =>
  STEPS.flatMap((g) => STEPS.map((b) => `#${two(r)}${two(g)}${two(b)}`)),
);

it("measures contrast as WCAG does", () => {
  expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
  expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  expect(contrast("#ffd23f", "#ffd23f")).toBe(1);
});

it("mixes two colours", () => {
  expect(mix("#ffffff", "#000000", 0.5)).toBe("#808080");
  expect(mix("#ff0000", "#0000ff", 0)).toBe("#0000ff");
});

it("knows a colour from anything else", () => {
  expect(["#ffd23f", "#FFD23F"].every(isHex)).toBe(true);
  expect(["ffd23f", "#fff", "#ffd23g", "red", 7, null, "#ffd23f;"].some(isHex)).toBe(false);
});

describe("whatever is chosen", () => {
  it("text can be read on the colour", () => {
    expect(EVERYWHERE.filter((c) => contrast(textOn(c), c) < 4.5)).toEqual([]);
  });

  it.each(THEMES)("text can be read on the background, %s", (theme) => {
    const bad = EVERYWHERE.filter((c) => {
      const p = palette(theme, THEME_COLORS[theme].accent, c);
      return [p.text, p.muted, p.danger, p.good].some(
        (ink) => contrast(ink, p.bg) < 4.5 || contrast(ink, p.soft) < 4.5,
      );
    });
    expect(bad).toEqual([]);
  });

  it.each(THEMES)("an outline of what to press stands out, %s", (theme) => {
    const { bg, text, off, focus } = palette(
      theme,
      THEME_COLORS[theme].accent,
      THEME_COLORS[theme].background,
    );
    for (const c of [text, off, focus]) expect(contrast(c, bg)).toBeGreaterThanOrEqual(3);
  });
});

describe("the background", () => {
  it("stays as chosen when it can", () => {
    for (const theme of THEMES)
      for (const [hex] of BACKGROUNDS[theme]) expect(readableBackground(theme, hex)).toBe(hex);
  });
  it("gets lighter in light, and darker in dark, until text can be read", () => {
    const light = readableBackground("light", "#ff6600");
    expect(light).not.toBe("#ff6600");
    expect(contrast(light, "#ffffff")).toBeLessThan(contrast("#ff6600", "#ffffff"));
    expect(readableBackground("dark", "#ffffff")).not.toBe("#ffffff");
  });
});

it("says when a colour is too close to the background", () => {
  expect(isFaint("light", "#f4f4f4", "#ffffff")).toBe(true);
  expect(isFaint("dark", "#222222", "#141414")).toBe(true);
  for (const theme of THEMES)
    for (const [accent] of ACCENTS)
      for (const [bg] of BACKGROUNDS[theme]) expect(isFaint(theme, accent, bg), bg).toBe(false);
});

it("fills the year from empty to the full colour", () => {
  const { levels, soft, accent } = palette("light", "#ffd23f", "#ffffff");
  expect([levels[0], levels[4]]).toEqual([soft, accent]);
  expect(new Set(levels).size).toBe(5);
});

describe("an accent chosen before 0.11.0", () => {
  it("becomes the colour of both themes", () => {
    expect(carryOldAccent({ accent: "teal" })).toEqual({
      lightAccent: "#0f766e",
      darkAccent: "#4fd6c4",
    });
  });
  it("leaves a newer choice, the old default and nonsense alone", () => {
    expect(carryOldAccent({ accent: "teal", darkAccent: "#123456" })).toEqual({});
    for (const accent of ["indigo", undefined, 4, "constructor"])
      expect(carryOldAccent({ accent })).toEqual({});
  });
});
