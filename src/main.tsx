import { render } from "preact";
import { App } from "./app/App";
import { setupAutoBackup } from "./app/backup";
import { setupPwa } from "./app/pwa";
import { watchSideways } from "./app/screen";
import { applyTheme } from "./app/theme";
import { init, ready, watchToday } from "./state/app";
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/layout.css";
import "./styles/water.css";
import "./styles/fill.css";
import "./styles/controls.css";
import "./styles/sheet.css";
import "./styles/today.css";
import "./styles/menu.css";
import "./styles/drag.css";
import "./styles/options.css";

applyTheme();
watchSideways();
setupPwa();
watchToday();
setupAutoBackup();
void init().then(() => {
  // Leaving the page at this moment breaks the fetch off: nothing to report, the next start has it.
  if (ready.value) import("./state/reminders").then((r) => r.startReminders(), console.warn);
});

const root = document.getElementById("app");
if (root) render(<App />, root);
