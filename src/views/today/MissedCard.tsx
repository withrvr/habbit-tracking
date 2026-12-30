import { clockText, toTime } from "../../domain/times";
import { habits, settings, today, updateMeta } from "../../state/app";
import { missed } from "../../state/notices";
import { doneHere, reportHash, wanted } from "../../state/reminders";
import { DoseCount } from "../../ui/DoseCount";

/** What would have been a notification while the app was closed. */
export default function MissedCard() {
  const list = missed.value.filter(wanted);
  if (list.length === 0) return null;
  return (
    <section class="card extras missed" aria-label="While the app was closed">
      <h3 class="section-head">
        <span class="section-name">While the app was closed</span>
        <button type="button" class="btn btn-small" onClick={() => void updateMeta({ missed: [] })}>
          Hide
        </button>
      </h3>
      <ul class="missed-list">
        {list.map((n) => {
          const habit = habits.value.find((h) => h.id === n.habitId);
          const clock = clockText(toTime(n.at), settings.value.clock);
          const time = n.date === today.value ? clock : `yesterday, ${clock}`;
          return (
            <li key={n.habitId ?? n.kind}>
              <span>
                <small class="muted">{time}</small>{" "}
                {habit
                  ? `${habit.emoji} ${habit.name}`
                  : n.kind === "morning"
                    ? "☀️ Morning brief"
                    : "🌙 End-of-day report"}
                {habit && <DoseCount habit={habit} date={n.date} />}
              </span>
              {habit ? (
                <button
                  type="button"
                  class="btn btn-small"
                  aria-label={`Done: ${habit.name}`}
                  onClick={() => void doneHere(n)}
                >
                  Done
                </button>
              ) : (
                <a class="btn btn-small" href={reportHash(n)}>
                  Open
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
