/**
 * Every colour of the app, worked out from the two that can be chosen: the colour that fills the
 * day, and the background. Text on them is always readable, whatever is chosen (ADR-012).
 */

/** "#rrggbb", lower case. */
export type Hex = string;
export type ThemeName = "light" | "dark";

export const THEME_COLORS = {
  light: { accent: "#ffd23f", background: "#ffffff" },
  dark: { accent: "#ffd23f", background: "#141414" },
} as const satisfies Record<ThemeName, { accent: Hex; background: Hex }>;

const INK = { light: "#151515", dark: "#f5f5f2" } as const;
/** Lines and empty parts are a little warm, so that they go with the yellow. */
const TINT = { light: "#202000", dark: "#f0f0d8" } as const;
const FIXED = {
  light: { danger: "#b3261e", good: "#0a6b46", focus: "#2b5cff" },
  dark: { danger: "#ff9a92", good: "#5fd0a0", focus: "#8fb0ff" },
} as const;

/** WCAG AA for text. */
const READABLE = 4.5;

export const isHex = (v: unknown): v is Hex => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

const channels = (hex: Hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

/** `share` of `a` in `b`: 0.1 is mostly `b`. */
export function mix(a: Hex, b: Hex, share: number): Hex {
  const [x, y] = [channels(a), channels(b)];
  const at = (i: number) => Math.round((x[i] ?? 0) * share + (y[i] ?? 0) * (1 - share));
  return `#${[0, 1, 2].map((i) => at(i).toString(16).padStart(2, "0")).join("")}`;
}

export const linear = (hex: Hex) =>
  channels(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });

function luminance(hex: Hex): number {
  const [r = 0, g = 0, b = 0] = linear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** From 1 (the same) to 21 (black on white), as in WCAG 2. */
export function contrast(a: Hex, b: Hex): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Dark or white text, whichever can be read on `fill`. One of the three always can. */
export const textOn = (fill: Hex): Hex =>
  [INK.light, "#ffffff"].find((ink) => contrast(ink, fill) >= READABLE) ?? "#000000";

export interface Palette {
  bg: Hex;
  text: Hex;
  /** Quiet text, also on `soft`. */
  muted: Hex;
  line: Hex;
  /** The outline of what is still to come. */
  edge: Hex;
  /** The empty part of a bar, a field, a button that is not chosen. */
  soft: Hex;
  /** A switch that is off. */
  off: Hex;
  accent: Hex;
  onAccent: Hex;
  danger: Hex;
  good: Hex;
  focus: Hex;
  /** From nothing done to all done, for the year. */
  levels: readonly [Hex, Hex, Hex, Hex, Hex];
}

const shades = (theme: ThemeName, bg: Hex) => {
  const text = INK[theme];
  const tint = TINT[theme];
  const dark = theme === "dark";
  return {
    bg,
    text,
    muted: mix(text, bg, 0.7),
    line: mix(tint, bg, 0.1),
    edge: mix(tint, bg, dark ? 0.29 : 0.25),
    soft: mix(tint, bg, dark ? 0.1 : 0.077),
    off: mix(text, bg, dark ? 0.44 : 0.49),
    ...FIXED[theme],
  };
};

const legible = (theme: ThemeName, bg: Hex): boolean => {
  const s = shades(theme, bg);
  return [s.muted, s.danger, s.good].every((ink) => contrast(ink, s.soft) >= READABLE);
};

/** The nearest shade of `wanted` that this theme's text can be read on: lighter, or darker. */
export function readableBackground(theme: ThemeName, wanted: Hex): Hex {
  const end = theme === "light" ? "#ffffff" : "#000000";
  for (let share = 0; share < 1; share += 0.02) {
    const bg = mix(end, wanted, share);
    if (legible(theme, bg)) return bg;
  }
  return end;
}

export function palette(theme: ThemeName, accent: Hex, background: Hex): Palette {
  const s = shades(theme, readableBackground(theme, background));
  const level = (share: number) => mix(accent, s.soft, share);
  return {
    ...s,
    accent,
    onAccent: textOn(accent),
    levels: [s.soft, level(0.35), level(0.6), level(0.8), accent],
  };
}

/** What the accent setting of 0.5.0 to 0.10.0 held, as the colours it stood for. */
const OLD_ACCENTS: Record<string, readonly [light: Hex, dark: Hex]> = {
  green: ["#047857", "#34d399"],
  blue: ["#2563eb", "#7aa7ff"],
  purple: ["#7c3aed", "#b79bff"],
  pink: ["#be185d", "#ff86bd"],
  teal: ["#0f766e", "#4fd6c4"],
  orange: ["#c2410c", "#ff9d66"],
  red: ["#b91c1c", "#ff8a8a"],
  amber: ["#92400e", "#f5b04f"],
  cyan: ["#0e7490", "#5cc8e6"],
};

/** Settings of before 0.11.0: an accent that was chosen becomes the colour of both themes. */
export function carryOldAccent(raw: Readonly<Record<string, unknown>>): {
  lightAccent?: Hex;
  darkAccent?: Hex;
} {
  const name = String(raw.accent);
  const old = Object.hasOwn(OLD_ACCENTS, name) && OLD_ACCENTS[name];
  if (!old || raw.lightAccent !== undefined || raw.darkAccent !== undefined) return {};
  return { lightAccent: old[0], darkAccent: old[1] };
}
