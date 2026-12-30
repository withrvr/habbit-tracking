import { computed, effect } from "@preact/signals";
import { type Palette, palette, type ThemeName } from "../domain/colors";
import type { Settings } from "../domain/types";
import { settings } from "../state/app";
import { route } from "./router";
import { media, wide } from "./screen";

const systemDark = media("(prefers-color-scheme: dark)");

/** The theme actually shown: the setting, or the system's when set to "system". */
export const effectiveTheme = computed<ThemeName>(() => {
  const t = settings.value.theme;
  if (t === "system") return systemDark.value ? "dark" : "light";
  return t;
});

export const paletteOf = (theme: ThemeName, s: Settings = settings.value): Palette =>
  theme === "dark"
    ? palette(theme, s.darkAccent, s.darkBackground)
    : palette(theme, s.lightAccent, s.lightBackground);

/** The palette as custom properties: `onAccent` is `--on-accent`. */
export function cssColors({ levels, ...plain }: Palette): Record<string, string> {
  const vars = Object.entries(plain).map(([k, v]) => [
    `--${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`,
    v,
  ]);
  return Object.fromEntries([...vars, ...levels.map((v, i) => [`--level-${i}`, v])]);
}

/** What Appearance says, on <html> for the styles, and the colour of the browser's top bar. */
export function applyTheme(): void {
  effect(() => {
    const { density, cells, showEmoji, weekendTint, habitColors } = settings.value;
    const theme = effectiveTheme.value;
    const colors = paletteOf(theme);
    const root = document.documentElement;
    Object.assign(root.dataset, {
      theme,
      density,
      cells,
      emoji: showEmoji ? "on" : "off",
      weekend: weekendTint ? "on" : "off",
      colors: habitColors ? "on" : "off",
    });
    for (const [name, value] of Object.entries(cssColors(colors)))
      root.style.setProperty(name, value);
    // The bar goes on into what is at the top: the day that fills up, or the page.
    const top = wide.value || route.value.name === "day" ? colors.soft : colors.bg;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", top);
  });
}
