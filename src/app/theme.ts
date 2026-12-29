import { computed, effect, signal } from "@preact/signals";
import { settings } from "../state/app";

const media = typeof matchMedia !== "undefined" ? matchMedia("(prefers-color-scheme: dark)") : null;
const systemDark = signal(media?.matches ?? false);
media?.addEventListener("change", (e) => {
  systemDark.value = e.matches;
});

/** The theme actually shown: the setting, or the system's when set to "system". */
export const effectiveTheme = computed<"light" | "dark">(() => {
  const t = settings.value.theme;
  if (t === "system") return systemDark.value ? "dark" : "light";
  return t;
});

/** What Appearance says, as attributes on <html> for the styles, and the browser's top bar colour. */
export function applyTheme(): void {
  effect(() => {
    const { look, accent, density, cells, showEmoji, weekendTint } = settings.value;
    const root = document.documentElement;
    Object.assign(root.dataset, {
      theme: effectiveTheme.value,
      look,
      accent,
      density,
      cells,
      emoji: showEmoji ? "on" : "off",
      weekend: weekendTint ? "on" : "off",
    });
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", getComputedStyle(root).getPropertyValue("--bg").trim());
  });
}
