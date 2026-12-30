import { planOn } from "../domain/plan";
import type { Habit, ISODate } from "../domain/types";
import { getEntry } from "../state/app";

/** " · 1 of 2" once some of the doses are taken, so that a press on Done is seen to count. */
export function DoseCount({ habit, date }: { habit: Habit; date: ISODate }) {
  const count = getEntry(habit.id, date)?.count ?? 0;
  if (count === 0) return null;
  return (
    <small class="muted">
      {" "}
      · {count} of {planOn(habit, date).doses}
    </small>
  );
}
