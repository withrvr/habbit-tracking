import { go } from "../../app/router";
import type { Scope } from "../../domain/dates";
import { pages, today } from "../../state/app";
import { openSheet } from "../../state/sheet";
import { lazy } from "../../ui/lazy";
import { PeriodHeader } from "../../ui/PeriodHeader";

const TemplateList = lazy(() => import("../menu/Templates"));

/**
 * First launch: no default habits. Add your own, or pick a template (PRODUCT §4). Once every page
 * is archived, it keeps the way back to their days.
 */
export function Onboarding(props: { period?: { scope: Scope; periodKey: string } }) {
  return (
    <div class="onboarding">
      {props.period && pages.value.length > 0 && <PeriodHeader {...props.period} />}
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
