import { go } from "../../app/router";
import type { Scope } from "../../domain/dates";
import { pages, today } from "../../state/app";
import { openSheet } from "../../state/sheet";
import { Fill } from "../../ui/Fill";
import { Icon } from "../../ui/Icon";
import { lazy } from "../../ui/lazy";
import { BackToNow, PeriodHeader } from "../../ui/PeriodHeader";

const TemplateList = lazy(() => import("../menu/Templates"));

/**
 * First launch: no default habits. Add your own, or pick a template (PRODUCT §4). Once every page
 * is archived, it keeps the way back to their days.
 */
export default function Onboarding(props: { period?: { scope: Scope; periodKey: string } }) {
  return (
    <div class="onboarding">
      {props.period && pages.value.length > 0 && (
        <PeriodHeader {...props.period}>
          <BackToNow {...props.period} />
        </PeriodHeader>
      )}
      {/* What a day looks like when most of it is done. */}
      <Fill percent={70} class="welcome" />
      <h1>Let's build your day</h1>
      <p class="muted lead">
        One thing at a time, until the page is full. Your habits stay on this device: nothing is
        sent anywhere, and there is nothing to sign up for.
      </p>
      <button
        type="button"
        class="btn btn-primary btn-block"
        onClick={() => openSheet({ kind: "new-habit", date: today.value, sectionId: null })}
      >
        <Icon name="plus" /> Add my first habit
      </button>
      <button type="button" class="btn btn-block" onClick={() => go("#/backup")}>
        I have a backup file
      </button>
      <h2 class="list-title">Or start from a template</h2>
      <TemplateList onApplied={() => undefined} />
    </div>
  );
}
