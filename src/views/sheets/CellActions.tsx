import { dayHash, go } from "../../app/router";
import { CELL_WORDS, cellState } from "../../domain/cells";
import { formatLong } from "../../domain/dates";
import { planOn } from "../../domain/plan";
import type { ISODate } from "../../domain/types";
import { clearTicks, setSkipped, toggleHabit } from "../../state/actions";
import { canTick, getEntry, habits, today } from "../../state/app";
import { closeSheet, openSheet } from "../../state/sheet";
import { Action, ActionList } from "../../ui/ActionList";
import { Sheet } from "../../ui/Sheet";

/** Hold a grid cell: that habit on that day. */
export function CellActions({ id, date }: { id: string; date: ISODate }) {
  const habit = habits.value.find((h) => h.id === id);
  if (!habit) return null;
  const state = cellState(habit, date, today.value, getEntry);
  const usable = canTick(date) && state !== "none";
  const { doses } = planOn(habit, date);
  const count = getEntry(id, date)?.count ?? 0;
  const then = (action: Promise<unknown>) => void action.then(closeSheet);
  return (
    <Sheet title={`${habit.emoji} ${habit.name}`.trim()} onClose={closeSheet}>
      <p class="muted sheet-sub">
        {formatLong(date)}: {CELL_WORDS[state]}
      </p>
      <ActionList>
        {usable && count < doses && (
          <Action icon="check" onClick={() => then(toggleHabit(habit, date))}>
            {doses > 1 ? `Tick ${count + 1} of ${doses}` : "Tick"}
          </Action>
        )}
        {count > 0 && (
          <Action icon="close" onClick={() => then(clearTicks(habit, date))}>
            {count > 1 ? `Clear the ${count} ticks` : "Clear the tick"}
          </Action>
        )}
        {usable && state !== "rest" && state !== "extra" && (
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
      {usable && state !== "rest" && state !== "extra" && (
        <p class="hint">A skipped day is left out of the score. It is never a miss.</p>
      )}
    </Sheet>
  );
}
