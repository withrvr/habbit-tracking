import { useEffect, useState } from "preact/hooks";
import { Fill } from "../../ui/Fill";

const SAMPLES = [
  ["☕", "Coffee"],
  ["🚶", "Walk"],
  ["📖", "Read"],
  ["😴", "Sleep"],
] as const;

/** Between two ticks of the day that plays by itself. */
const STEP = 1500;
/** How long the full day stays, in steps. */
const REST = 2;

/**
 * The idea of the app without words: a small day that ticks itself and fills up, until somebody
 * touches it. Then it is theirs to try. It is nobody's data and nothing of it is kept.
 */
export function TryDay() {
  const [own, setOwn] = useState<readonly boolean[] | null>(null);
  const [step, setStep] = useState(1);
  const playing = own === null;
  useEffect(() => {
    if (!playing || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setStep((s) => (s + 1) % (SAMPLES.length + REST)), STEP);
    return () => clearInterval(timer);
  }, [playing]);

  const ticks = own ?? SAMPLES.map((_, i) => i < step);
  const done = ticks.filter(Boolean).length;
  const percent = (100 * done) / SAMPLES.length;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be laid out like this.
    <div role="group" aria-label="An example day to try">
      <Fill percent={percent} class="try-day">
        <p class="score-number">
          {percent}
          <small>%</small>
        </p>
        <p class="try-words">
          <strong>
            {done} of {SAMPLES.length} done
          </strong>
          <span>
            {playing || done === 0
              ? "An example day. Tap to try it."
              : done < SAMPLES.length
                ? "And the day fills up."
                : "A full day! Now make it yours."}
          </span>
        </p>
        <div class="try-habits">
          {SAMPLES.map(([emoji, name], i) => (
            <button
              key={name}
              type="button"
              aria-pressed={ticks[i]}
              aria-label={name}
              onClick={() => setOwn(ticks.map((t, at) => (at === i ? !t : t)))}
            >
              {emoji}
            </button>
          ))}
        </div>
      </Fill>
    </div>
  );
}
