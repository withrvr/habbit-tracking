import "../../styles/welcome.css";
import { useState } from "preact/hooks";
import { go } from "../../app/router";
import type { Scope } from "../../domain/dates";
import { pages, today } from "../../state/app";
import { openSheet } from "../../state/sheet";
import { Icon } from "../../ui/Icon";
import { Install } from "../../ui/Install";
import { lazy } from "../../ui/lazy";
import { BackToNow, PeriodHeader } from "../../ui/PeriodHeader";
import { TryDay } from "./TryDay";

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
      <TryDay />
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
      {pages.value.length === 0 && (
        <div class="film-and-install">
          <section>
            <h2 class="list-title">Keep it one tap away</h2>
            <Install />
            <ul class="promises">
              <li>
                <strong>Opens like any other app</strong>
                From your home screen or Start menu, also without internet.
              </li>
              <li>
                <strong>Everything stays on this device</strong>
                No account, no ads, nobody watching. A backup is one file.
              </li>
            </ul>
          </section>
          <Film />
        </div>
      )}
      <h2 class="list-title">Or start from a template</h2>
      <TemplateList onApplied={() => undefined} />
    </div>
  );
}

/** Every screen in one minute. It is not kept for offline use, so without internet it is not there. */
function Film() {
  const [gone, setGone] = useState(false);
  if (gone) return null;
  const base = `${import.meta.env.BASE_URL}film/habit-tracker`;
  return (
    <section class="film">
      <h2 class="list-title">See it in one minute</h2>
      <video
        // Safari on a phone only shows the first picture when it is asked for a moment.
        src={`${base}.mp4#t=0.001`}
        controls
        playsInline
        preload="metadata"
        aria-label="A film of one minute that shows every screen of the app"
        onError={() => setGone(true)}
      >
        <track kind="captions" src={`${base}.vtt`} srcLang="en" label="English" />
      </video>
    </section>
  );
}
