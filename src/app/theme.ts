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

/** Apply the theme to <html> and the browser's top bar colour. */
export function applyTheme(): void {
  effect(() => {
    const t = effectiveTheme.value;
    document.documentElement.dataset.theme = t;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", t === "dark" ? "#0b0b0f" : "#f2f2f7");
  });
}
