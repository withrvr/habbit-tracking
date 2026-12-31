import "../styles/install.css";
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { install } from "../app/install";
import { installed } from "../app/pwa";
import { Icon } from "./Icon";

/** Puts the app on this device: with one press where the browser allows it, else step by step. */
export function Install() {
  const [steps, setSteps] = useState(false);
  if (installed.value)
    return (
      <>
        <p class="muted" role="status">
          Installed. Open it from your home screen or Start menu.
        </p>
        {navigator.userAgent.includes("Windows") && <StartWithWindows />}
      </>
    );
  return (
    <>
      <button
        type="button"
        class="btn btn-primary btn-block install"
        onClick={async () => setSteps(!(await install()))}
      >
        <Icon name="download" /> Install the app
      </button>
      {steps && <Steps />}
    </>
  );
}

/** Only Safari on an iPhone or iPad says whether it runs from the Home Screen. */
const IS_IOS = "standalone" in navigator;

const MOVES =
  "The installed app starts empty. If you have habits here, a backup file brings them over.";

/** What to press in this browser, in its own words. */
function wayIn(ua: string): { steps: ComponentChildren[]; note: string } {
  const press = (label: string) => <strong>{label}</strong>;
  if (IS_IOS)
    return {
      steps: [
        <>
          Press {press("Share")} <Icon name="share" size={18} /> in the bar of the browser. Not
          there? Press {press("⋯")} first.
        </>,
        <>Scroll down and choose {press("Add to Home Screen")}.</>,
        <>Press {press("Add")}.</>,
      ],
      note: `${MOVES} Best do it before you start: Safari may clear a page that was not opened for 7 days.`,
    };
  const elsewhere = "Not there? It may be installed already, or open this page in Chrome.";
  if (ua.includes("Android"))
    return {
      steps: [
        <>
          Open the menu of the browser: {press("⋮")} or {press("≡")}.
        </>,
        <>
          Choose {press("Install app")} or {press("Add to Home screen")}.
        </>,
        <>Press {press("Install")}.</>,
      ],
      note: elsewhere,
    };
  if (ua.includes("Firefox"))
    return {
      steps: [
        <>
          Open this page in {press("Chrome")} or {press("Edge")}.
        </>,
        <>Press {press("Install the app")} there.</>,
      ],
      note: MOVES,
    };
  if (ua.includes("Edg/"))
    return {
      steps: [
        <>Open the menu of Edge: {press("⋯")}, at the top right.</>,
        <>
          Choose {press("Apps")}. In some versions it is under {press("More tools")}.
        </>,
        <>Press {press("Install this site as an app")}.</>,
      ],
      note: elsewhere,
    };
  if (ua.includes("Macintosh") && !ua.includes("Chrome"))
    return {
      steps: [<>Open {press("File")} in the menu bar.</>, <>Choose {press("Add to Dock")}.</>],
      note: MOVES,
    };
  return {
    steps: [
      <>Open the menu of the browser: {press("⋮")}, at the top right.</>,
      <>Choose {press("Cast, save and share")}.</>,
      <>Press {press("Install page as app")}.</>,
    ],
    note: elsewhere,
  };
}

function Steps() {
  const { steps, note } = wayIn(navigator.userAgent);
  return (
    <div class="steps" role="status">
      <p>In this browser it takes a few steps:</p>
      <ol>
        {steps.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </ol>
      <p class="muted">{note}</p>
    </div>
  );
}

/** Reminders come while the app runs, so it helps when Windows opens it. A page cannot ask for it. */
const StartWithWindows = () => (
  <details>
    <summary>Start it with Windows, so reminders come all day</summary>
    <p class="muted">
      In Edge, open <strong>edge://apps</strong>, press ⋯ next to Habit Tracker and choose{" "}
      <strong>Auto-start on device login</strong>.
    </p>
    <p class="muted">
      In Chrome, open <strong>chrome://apps</strong>, right-click Habit Tracker and choose{" "}
      <strong>Start app when you sign in</strong>.
    </p>
  </details>
);
