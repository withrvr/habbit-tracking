import { type Hex, linear, palette, type ThemeName } from "./colors";

/** What the colour editor of Settings needs, and no other screen. */

/** Ready colours to start from. Any other can be chosen too. */
export const ACCENTS: readonly (readonly [Hex, string])[] = [
  ["#ffd23f", "Yellow"],
  ["#ff9f45", "Orange"],
  ["#ff7a70", "Coral"],
  ["#ff9ecb", "Pink"],
  ["#b9a2ff", "Lilac"],
  ["#7fb5ff", "Blue"],
  ["#56d3c4", "Teal"],
  ["#7ed67e", "Green"],
];
export const BACKGROUNDS: Record<ThemeName, readonly (readonly [Hex, string])[]> = {
  light: [
    ["#ffffff", "White"],
    ["#faf6ee", "Cream"],
    ["#f3f7f2", "Mint"],
    ["#f2f5fb", "Sky"],
    ["#fbf3f5", "Rose"],
  ],
  dark: [
    ["#141414", "Black grey"],
    ["#000000", "Black"],
    ["#1b1712", "Coffee"],
    ["#101a16", "Forest"],
    ["#11151f", "Night"],
  ],
};

/** Lightness, green to red, blue to yellow (OKLab), so that a distance is what an eye sees. */
function oklab(hex: Hex): [number, number, number] {
  const [r = 0, g = 0, b = 0] = linear(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Below this the full part of a bar is hard to tell from its empty part. */
const VISIBLE = 0.08;
export function isFaint(theme: ThemeName, accent: Hex, background: Hex): boolean {
  const empty = oklab(palette(theme, accent, background).soft);
  return Math.hypot(...oklab(accent).map((v, i) => v - (empty[i] ?? 0))) < VISIBLE;
}
