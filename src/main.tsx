import { render } from "preact";
import { App } from "./app/App";
import { setupAutoBackup } from "./app/backup";
import { setupPwa } from "./app/pwa";
import { applyTheme } from "./app/theme";
import { init, ready, watchToday } from "./state/app";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/looks.css";

applyTheme();
setupPwa();
watchToday();
setupAutoBackup();
void init().then(() => {
  if (ready.value) void import("./state/reminders").then((r) => r.startReminders());
});

const root = document.getElementById("app");
if (root) render(<App />, root);
