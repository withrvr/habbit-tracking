import { useState } from "preact/hooks";
import { formatLong } from "../../domain/dates";
import { GENERAL_SECTION } from "../../domain/factory";
import { daysLabel, isPlannedOn, planOn } from "../../domain/plan";
import { streakWords } from "../../domain/streaks";
import { timeLabel } from "../../domain/times";
import type { Habit, ISODate } from "../../domain/types";
import {
  clearTicks,
  deleteHabit,
  duplicateHabit,
  moveHabit,
  nudgeHabit,
  setArchived,
  setSkipped,
  ticksOf,
} from "../../state/actions";
import {
  activePages,
  canTick,
  getEntry,
  habits,
  sectionsByPage,
  settings,
  today,
} from "../../state/app";
import { streak } from "../../state/scores";
import { closeSheet, openSheet } from "../../state/sheet";
import { Action, ActionList } from "../../ui/ActionList";
import { Confirm } from "../../ui/Confirm";
import { Sheet } from "../../ui/Sheet";

/** Long-press on a habit: everything that can be done to it (PRODUCT §8). */
export function HabitActions({ id, date }: { id: string; date?: ISODate }) {
  const [step, setStep] = useState<"list" | "move" | "delete" | "streaks">("list");
  const habit = habits.value.find((h) => h.id === id);
  if (!habit) return null;
  const plan = planOn(habit, today.value);
  const run = streak(habit, today.value);
  const count = date ? (getEntry(id, date)?.count ?? 0) : 0;
  const skipped = date ? getEntry(id, date)?.skipped === true : false;
  // A tick or skip on a day to come can be taken back, even when they are no longer allowed.
  const open = date !== undefined && canTick(date);
  const canSkip = date !== undefined && isPlannedOn(habit, date) && (open || skipped);
  const shown = date ? (h: Habit) => isPlannedOn(h, date) : undefined;
  const archived = habit.archivedAt !== null;
  const title = `${habit.emoji} ${habit.name}`.trim();
  const then = (action: Promise<unknown>) => void action.then(closeSheet);

  if (step === "move") return <MoveHabit habit={habit} />;
  if (step === "streaks")
    return (
      <Sheet title={`Streaks: ${title}`} onClose={closeSheet}>
        <ul class="runs">
          {run.runs.toReversed().map((r) => (
            <li key={r.start} class={r.length === run.best ? "is-best" : ""}>
              <span>
                {r.start === r.end
                  ? formatLong(r.start)
                  : `${formatLong(r.start)} – ${formatLong(r.end)}`}
              </span>
              <strong>
                🔥 {streakWords(r.length, run.unit)}
                {r.length === run.best && " (best)"}
              </strong>
            </li>
          ))}
        </ul>
      </Sheet>
    );
  return (
    <Sheet title={title} onClose={closeSheet}>
      <p class="muted sheet-sub">
        {[
          daysLabel(plan.days),
          timeLabel(plan, settings.value),
          plan.goal.period !== "day" && `${plan.goal.target} a ${plan.goal.period}`,
          run.best > 0 && `🔥 ${streakWords(run.current, run.unit)}, best ${run.best}`,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {step === "delete" ? (
        <Confirm
          text={deleteQuestion(habit)}
          action="Delete"
          onCancel={() => setStep("list")}
          onConfirm={() => then(deleteHabit(habit))}
        />
      ) : (
        <ActionList>
          <Action icon="edit" onClick={() => openSheet({ kind: "edit-habit", id })}>
            Edit
          </Action>
          <Action icon="days" onClick={() => openSheet({ kind: "edit-habit", id, focus: "days" })}>
            Change days
          </Action>
          {date && count > 0 && (planOn(habit, date).doses > 1 || !open) && (
            <Action icon="close" onClick={() => then(clearTicks(habit, date))}>
              {count > 1 ? `Clear the ${count} ticks` : "Clear the tick"}
            </Action>
          )}
          {canSkip && date && (
            <Action icon="skip" onClick={() => then(setSkipped(habit, date, !skipped))}>
              {skipped ? "Do not skip this day" : "Skip this day"}
            </Action>
          )}
          {run.runs.length > 0 && (
            <Action icon="streak" onClick={() => setStep("streaks")}>
              Streak history
            </Action>
          )}
          <Action icon="move" onClick={() => setStep("move")}>
            Move to another section or page
          </Action>
          <Action
            icon="split"
            onClick={() =>
              openSheet({ kind: "new-section", pageId: habit.pageId, atHabitId: habit.id })
            }
          >
            Start a new section here
          </Action>
          <Action icon="up" onClick={() => void nudgeHabit(id, -1, shown)}>
            Move up
          </Action>
          <Action icon="down" onClick={() => void nudgeHabit(id, 1, shown)}>
            Move down
          </Action>
          <Action icon="copy" onClick={() => then(duplicateHabit(habit))}>
            Duplicate
          </Action>
          <Action
            icon={archived ? "restore" : "archive"}
            onClick={() => then(setArchived(habit, !archived))}
          >
            {archived ? "Restore from the archive" : "Archive"}
          </Action>
          <Action
            icon="trash"
            danger
            onClick={() =>
              settings.value.confirmDelete ? setStep("delete") : then(deleteHabit(habit))
            }
          >
            Delete…
          </Action>
        </ActionList>
      )}
    </Sheet>
  );
}

function deleteQuestion(habit: Habit): string {
  const n = ticksOf([habit]).length;
  const ticks = n > 0 ? ` and its ${n} tick${n === 1 ? "" : "s"}` : "";
  const archive = habit.archivedAt ? "" : " Archive keeps them instead.";
  return `Delete “${habit.name}”${ticks}?${archive}`;
}

function MoveHabit({ habit }: { habit: Habit }) {
  return (
    <Sheet title={`Move “${habit.name}”`} onClose={closeSheet}>
      {activePages.value.map((page) => (
        <section key={page.id} aria-label={page.name}>
          <h3 class="section-title">
            {page.emoji} {page.name}
          </h3>
          <ActionList>
            {(sectionsByPage.value.get(page.id) ?? []).map((s) => (
              <Action
                key={s.id}
                icon="section"
                disabled={s.id === habit.sectionId}
                onClick={() => void moveHabit(habit.id, s.id, null).then(closeSheet)}
              >
                {s.name === GENERAL_SECTION ? page.name : `${s.emoji} ${s.name}`}
                {s.id === habit.sectionId && " (here now)"}
              </Action>
            ))}
          </ActionList>
        </section>
      ))}
    </Sheet>
  );
}
