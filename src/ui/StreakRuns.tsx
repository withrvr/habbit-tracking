import { formatLong } from "../domain/dates";
import { type Streak, streakWords } from "../domain/streaks";

/** Every run of a habit, newest first, with the best one marked. */
export function StreakRuns({ streak, limit }: { streak: Streak; limit?: number }) {
  const runs = streak.runs.toReversed();
  const shown = limit ? runs.slice(0, limit) : runs;
  // The best one is worth seeing, however long ago it was.
  const best = runs.find((r) => r.length === streak.best);
  if (best && !shown.includes(best)) shown.push(best);
  return (
    <ul class="runs">
      {shown.map((r) => (
        <li key={r.start} class={r.length === streak.best ? "is-best" : ""}>
          <span>
            {r.start === r.end
              ? formatLong(r.start)
              : `${formatLong(r.start)} – ${formatLong(r.end)}`}
          </span>
          <strong>
            🔥 {streakWords(r.length, streak.unit)}
            {r.length === streak.best && " (best)"}
          </strong>
        </li>
      ))}
    </ul>
  );
}
