import { dayHash, go } from "../../app/router";
import { CELL_WORDS, cellState } from "../../domain/cells";
import { formatLong } from "../../domain/dates";
import { planOn } from "../../domain/plan";
import type { ISODate } from "../../domain/types";
import { clearTicks, setSkipped, toggleHabit } from "../../state/actions";
import { getEntry, habits, today } from "../../state/app";
import { closeSheet, openSheet } from "../../state/sheet";
import { Action, ActionList } from "../../ui/ActionList";
import { Sheet } from "../../ui/Sheet";

/** Hold a grid cell: that habit on that day. */
export function CellActions({ id, date }: { id: string; date: ISODate }) {
  const habit = habits.value.find((h) => h.id === id);
  if (!habit) return null;
  const state = cellState(habit, date, today.value, getEntry(id, date));
  const ticked = state === "done" || state === "extra";
  const past = date <= today.value && state !== "none";
  const then = (action: Promise<unknown>) => void action.then(closeSheet);
  return (
    <Sheet title={`${habit.emoji} ${habit.name}`.trim()} onClose={closeSheet}>
      <p class="muted sheet-sub">
        {formatLong(date)}: {CELL_WORDS[state]}
      </p>
      <ActionList>
        {past && (
          <Action
            icon={ticked ? "close" : "check"}
            onClick={() =>
              then(
                ticked
                  ? clearTicks(habit, date)
                  : toggleHabit(habit, date, planOn(habit, date).doses),
              )
            }
          >
            {ticked ? "Clear the tick" : "Tick"}
          </Action>
        )}
        {past && state !== "rest" && state !== "extra" && (
          <Action icon="skip" onClick={() => then(setSkipped(habit, date, state !== "skipped"))}>
            {state === "skipped" ? "Do not skip this day" : "Skip this day"}
          </Action>
        )}
        <Action icon="note" onClick={() => openSheet({ kind: "note", scope: "day", key: date })}>
          Add a note for this day
        </Action>
        <Action
          icon="today"
          onClick={() => {
            closeSheet();
            go(dayHash(date, today.value));
          }}
        >
          Open this day
        </Action>
        <Action icon="edit" onClick={() => openSheet({ kind: "edit-habit", id })}>
          Edit the habit
        </Action>
      </ActionList>
      {past && state !== "rest" && state !== "extra" && (
        <p class="hint">A skipped day is left out of the score. It is never a miss.</p>
      )}
    </Sheet>
  );
}
