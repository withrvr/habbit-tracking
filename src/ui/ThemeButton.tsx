import { effectiveTheme } from "../app/theme";
import { saveSettings } from "../state/app";
import { Icon } from "./Icon";

export function ThemeButton() {
  const dark = effectiveTheme.value === "dark";
  return (
    <button
      type="button"
      class="icon-btn theme-btn"
      aria-label={dark ? "Use light theme" : "Use dark theme"}
      onClick={() => void saveSettings({ theme: dark ? "light" : "dark" })}
    >
      <Icon name={dark ? "sun" : "moon"} />
    </button>
  );
}
