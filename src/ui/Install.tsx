import { install, installed, installPrompt } from "../app/pwa";

/** Only Safari on an iPhone or iPad says whether it runs from the Home Screen. */
const IS_IOS = "standalone" in navigator;

/** How to put the app on this device: a button where the browser has one, or the way to it. */
export function Install() {
  if (installed.value)
    return (
      <>
        <p class="muted">Installed. Open it from your home screen or Start menu.</p>
        {navigator.userAgent.includes("Windows") && <StartWithWindows />}
      </>
    );
  if (installPrompt.value)
    return (
      <button type="button" class="btn btn-primary" onClick={() => void install()}>
        Install the app
      </button>
    );
  if (IS_IOS)
    return (
      <>
        <p class="muted">
          In Safari: <strong>Share</strong>, then <strong>Add to Home Screen</strong>.
        </p>
        <p class="muted">
          Do it before you start. Safari may clear a page that was not opened for 7 days; the app on
          the Home Screen keeps its habits. It starts empty: a backup file brings over what is here.
        </p>
      </>
    );
  return (
    <p class="muted">
      Use the browser menu: <strong>Install app</strong> or <strong>Add to Home screen</strong>.
    </p>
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
