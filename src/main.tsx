import { render } from "preact";
import { App } from "./app/App";
import { setupPwa } from "./app/pwa";
import { applyTheme } from "./app/theme";
import { init, watchToday } from "./state/app";
import "./styles/tokens.css";
import "./styles/base.css";

applyTheme();
setupPwa();
watchToday();
void init();

const root = document.getElementById("app");
if (root) render(<App />, root);
