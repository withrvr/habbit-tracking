import { go } from "../app/router";
import { today } from "../state/app";
import { openSheet } from "../state/sheet";
import { lazy } from "../ui/lazy";

const TemplateList = lazy(() => import("./Templates"));

/** First launch: no default habits. Add your own, or pick a template (PRODUCT §4). */
export function Onboarding() {
  return (
    <div class="onboarding">
      <div class="hero">
        <div class="logo" aria-hidden="true">
          ✓
        </div>
        <h1>Let's build your day</h1>
        <p class="muted">
          Your habits stay on this device. Nothing is sent anywhere, and there is nothing to sign up
          for.
        </p>
      </div>
      <button
        type="button"
        class="btn btn-primary btn-block"
        onClick={() => openSheet({ kind: "new-habit", date: today.value, sectionId: null })}
      >
        + Add my first habit
      </button>
      <button type="button" class="btn btn-block" onClick={() => go("#/backup")}>
        I have a backup file
      </button>
      <h2 class="list-title">or start from a template</h2>
      <TemplateList onApplied={() => undefined} />
    </div>
  );
}
