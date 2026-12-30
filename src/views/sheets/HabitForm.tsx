import { useEffect, useRef, useState } from "preact/hooks";
import { FIRST_DATE } from "../../domain/dates";
import { cleanName, GENERAL_SECTION, NO_REMINDER } from "../../domain/factory";
import { type PlanPatch, planDiff, planOn, tidyTerms } from "../../domain/plan";
import {
  HABIT_COLORS,
  type Habit,
  type ISODate,
  type PlanVersion,
  type Reminder,
} from "../../domain/types";
import { addHabit, updateHabit } from "../../state/actions";
import {
  activePages,
  defaultSectionId,
  habits,
  sections,
  sectionsByPage,
  settings,
  today,
} from "../../state/app";
import { closeSheet } from "../../state/sheet";
import { ColorField, EmojiField, NameField, WeekdayField } from "../../ui/forms/fields";
import { DosesField, GoalField, Stepper, TimeField } from "../../ui/forms/planFields";
import { ReminderField } from "../../ui/forms/ReminderField";
import { Sheet } from "../../ui/Sheet";
import { showToast } from "../../ui/toast";

interface Draft {
  name: string;
  emoji: string;
  color: string;
  sectionId: string | null;
  plan: Omit<PlanVersion, "from">;
  reminder: Reminder;
}

const nextColor = (color: string) =>
  HABIT_COLORS[(HABIT_COLORS.indexOf(color as never) + 1) % HABIT_COLORS.length] ?? "green";

/** What a new habit starts with in this section. */
const startingPlan = (sectionId: string | null): Draft["plan"] => {
  const defaults = sections.value.find((s) => s.id === sectionId)?.defaults;
  const { doseTimes, ...plan } = settings.value.newHabit.plan;
  // A section's own time goes before the usual times of the doses.
  return { ...plan, ...(doseTimes && !defaults?.time && { doseTimes }), ...defaults };
};

export function NewHabit(props: { date: ISODate; sectionId: string | null }) {
  const [draft, setDraft] = useState<Draft>(() => {
    const sectionId = props.sectionId ?? defaultSectionId();
    const { emoji, color, reminder = NO_REMINDER } = settings.value.newHabit;
    return { name: "", emoji, color, sectionId, plan: startingPlan(sectionId), reminder };
  });
  /** A new form after each habit: at its top, with the name to type. */
  const [added, setAdded] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (added === 0) return;
    form.current?.querySelector<HTMLElement>("[autofocus]")?.focus();
    form.current?.closest("dialog")?.scrollTo(0, 0);
  }, [added]);
  /** Set once the plan is changed by hand, so changing section stops replacing them. */
  const chosen = useRef(false);
  const valid = cleanName(draft.name).length > 0;

  function change(patch: Partial<Draft>) {
    if (patch.plan) chosen.current = true;
    setDraft((d) => {
      const next = { ...d, ...patch };
      if (patch.sectionId && !chosen.current) next.plan = startingPlan(patch.sectionId);
      return next;
    });
  }

  async function submit(another: boolean) {
    if (!valid) return;
    const habit = await addHabit({ ...draft, plan: tidyTerms(draft.plan) }, props.date);
    if (!habit) return;
    if (!another) return closeSheet();
    chosen.current = false;
    setAdded(added + 1);
    setDraft({
      name: "",
      emoji: settings.value.newHabit.emoji,
      color: nextColor(draft.color),
      sectionId: habit.sectionId,
      plan: startingPlan(habit.sectionId),
      reminder: settings.value.newHabit.reminder ?? NO_REMINDER,
    });
    showToast({ text: `Added “${habit.name}”.` }, 2000);
  }

  return (
    <Sheet title="New habit" onClose={closeSheet}>
      <form
        ref={form}
        class="form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(false);
        }}
      >
        <HabitFields key={added} draft={draft} onChange={change} autoFocus />
        <div class="actions sheet-actions">
          <button type="button" class="btn" disabled={!valid} onClick={() => void submit(true)}>
            Add another
          </button>
          <button type="submit" class="btn btn-primary" disabled={!valid}>
            Add
          </button>
        </div>
      </form>
    </Sheet>
  );
}

export function EditHabit(props: { id: string; focus?: "days" }) {
  const habit = habits.value.find((h) => h.id === props.id);
  // Deleted in another tab while the sheet was open.
  if (!habit) return null;
  return <EditForm habit={habit} focus={props.focus} />;
}

function EditForm({ habit, focus }: { habit: Habit; focus?: "days" }) {
  const { from: _, ...current } = planOn(habit, today.value);
  const [draft, setDraft] = useState<Draft>({
    name: habit.name,
    emoji: habit.emoji,
    color: habit.color,
    sectionId: habit.sectionId,
    plan: current,
    reminder: habit.reminder,
  });
  const [startDate, setStartDate] = useState(habit.startDate);
  const [applies, setApplies] = useState<"today" | "past">("today");
  const [error, setError] = useState<string | null>(null);
  const changes = planDiff(planOn(habit, today.value), tidyTerms(draft.plan));
  const planChanged = Object.keys(changes).length > 0;

  async function save() {
    if (!cleanName(draft.name)) return setError("Give the habit a name.");
    if (startDate > today.value) return setError("The start date cannot be in the future.");
    const { plan: _, sectionId, ...fields } = draft;
    const ok = await updateHabit(habit, {
      ...fields,
      sectionId: sectionId ?? habit.sectionId,
      startDate: startDate || habit.startDate,
      ...(planChanged ? { plan: { patch: changes, applies } } : {}),
    });
    if (ok) closeSheet();
  }

  return (
    <Sheet title="Edit habit" onClose={closeSheet}>
      <form
        class="form"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <HabitFields
          draft={draft}
          onChange={(patch) => {
            setDraft((d) => ({ ...d, ...patch }));
            setError(null);
          }}
          focus={focus}
        />
        {planChanged && habit.startDate < today.value && (
          <fieldset class="field">
            <legend>When does this change apply?</legend>
            <div class="segmented">
              <button
                type="button"
                class={applies === "today" ? "is-on" : ""}
                aria-pressed={applies === "today"}
                onClick={() => setApplies("today")}
              >
                From today
              </button>
              <button
                type="button"
                class={applies === "past" ? "is-on" : ""}
                aria-pressed={applies === "past"}
                onClick={() => setApplies("past")}
              >
                Also the past
              </button>
            </div>
            <small class="hint">
              {applies === "today"
                ? "Earlier days keep their old plan and percentages."
                : "The same change is made to every earlier day, with its percentages and streaks."}
            </small>
          </fieldset>
        )}
        <label class="field">
          <span>Tracked from</span>
          <input
            type="date"
            value={startDate}
            min={FIRST_DATE}
            max={today.value}
            onInput={(e) => setStartDate(e.currentTarget.value)}
          />
          <small class="hint">
            Days before this are not counted. Set it earlier to fill in past days.
          </small>
        </label>
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
        <div class="actions sheet-actions">
          <button type="submit" class="btn btn-primary">
            Save
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function HabitFields(props: {
  draft: Draft;
  onChange: (patch: Partial<Draft>) => void;
  autoFocus?: boolean;
  focus?: "days";
}) {
  const { draft, onChange } = props;
  const daysRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (props.focus !== "days") return;
    daysRef.current?.scrollIntoView({ block: "center" });
    daysRef.current?.querySelector("button")?.focus();
  }, [props.focus]);
  const { plan } = draft;
  // Open at once when something in it is set.
  const [isPlain] = useState(plan.doses === 1 && plan.points === 1 && plan.goal.period === "day");
  const setPlan = (patch: PlanPatch) => onChange({ plan: { ...plan, ...patch } });
  return (
    <>
      <div class="field-row">
        <EmojiField value={draft.emoji} onChange={(emoji) => onChange({ emoji })} />
        <NameField
          value={draft.name}
          placeholder="e.g. Walk 30 minutes"
          autoFocus={props.autoFocus}
          onChange={(name) => onChange({ name })}
        />
      </div>
      <ColorField value={draft.color} onChange={(color) => onChange({ color })} />
      <div ref={daysRef}>
        <WeekdayField
          legend="Repeat on"
          value={plan.days}
          onChange={(days) => {
            const { goal } = plan;
            // "5 a week" makes no sense on 3 days.
            const target =
              goal.period === "week" ? Math.min(goal.target, days.length) : goal.target;
            setPlan({ days, goal: { ...goal, target } });
          }}
        />
      </div>
      {!plan.doseTimes && (
        <TimeField
          legend="Time"
          value={plan.time}
          parts={settings.value.dayParts}
          onChange={(time) => setPlan({ time })}
        />
      )}
      <ReminderField
        value={draft.reminder}
        plan={plan}
        onChange={(reminder) => onChange({ reminder })}
      />
      {activePages.value.length > 0 && (
        <label class="field">
          <span>Page and section</span>
          <select
            value={draft.sectionId ?? ""}
            onChange={(e) => onChange({ sectionId: e.currentTarget.value || null })}
          >
            {activePages.value.map((p) => (
              <optgroup key={p.id} label={`${p.emoji} ${p.name}`}>
                {(sectionsByPage.value.get(p.id) ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name === GENERAL_SECTION ? p.name : `${p.name} › ${s.emoji} ${s.name}`}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      )}
      <details class="more" open={!isPlain}>
        <summary>More: times a day, goal, points</summary>
        <DosesField doses={plan.doses} doseTimes={plan.doseTimes} onChange={setPlan} />
        <GoalField
          value={plan.goal}
          days={plan.days.length}
          onChange={(goal) => setPlan({ goal })}
        />
        <fieldset class="field">
          <legend>Weight in the score</legend>
          <Stepper
            label="Points"
            value={plan.points}
            max={10}
            onChange={(points) => setPlan({ points })}
          />
        </fieldset>
      </details>
    </>
  );
}
