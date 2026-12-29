import type { Streak } from "../domain/streaks";

const SHORT = { day: "", week: "w", month: "m" };

/** 🔥12, or 🔥6w for a weekly goal. Nothing at all for no streak. */
export function StreakBadge({ streak, atRisk }: { streak: Streak; atRisk?: boolean }) {
  if (streak.current === 0) return null;
  return (
    <span class={`streak ${atRisk ? "is-at-risk" : ""}`} aria-hidden="true">
      🔥{streak.current}
      {SHORT[streak.unit]}
    </span>
  );
}
