import { useState } from "preact/hooks";
import { cleanName, GENERAL_SECTION } from "../../domain/factory";
import { habitsIn } from "../../domain/ordering";
import { daysLabel, isPlannedOn } from "../../domain/plan";
import { ALL_WEEKDAYS, type Habit, type HabitTime, type ISODate } from "../../domain/types";
import {
  addSection,
  deleteSection,
  nudgeSection,
  type SectionInput,
  startSectionAt,
  updateSection,
} from "../../state/actions";
import { habits, sections, sectionsByPage, settings, today } from "../../state/app";
import { closeSheet, openSheet } from "../../state/sheet";
import { Action, ActionList } from "../../ui/ActionList";
import { Confirm } from "../../ui/Confirm";
import { EmojiField, NameField, WeekdayField } from "../../ui/forms/fields";
import { TimeField } from "../../ui/forms/planFields";
import { Sheet } from "../../ui/Sheet";

const SUGGESTIONS = [
  ["☀️", "Morning"],
  ["🏢", "Before office"],
  ["🌤️", "Afternoon"],
  ["🏠", "After office"],
  ["🌆", "Evening"],
  ["🌙", "Night"],
  ["😴", "Before sleep"],
] as const;

export function NewSection(props: { pageId: string; afterId?: string; atHabitId?: string }) {
  const at = habits.value.find((h) => h.id === props.atHabitId);
  const below = at
    ? habitsIn(habits.value, at.sectionId).filter((h) => h.order >= at.order).length
    : 0;
  return (
    <SectionForm
      title={at ? `New section at “${at.name}”` : "New section"}
      hint={
        at
          ? `“${at.name}”${below > 1 ? ` and the ${below - 1} below it` : ""} will move into it.`
          : undefined
      }
      initial={{ name: "", emoji: "", defaults: {} }}
      suggest
      submit="Add section"
      onSubmit={(input) =>
        at ? startSectionAt(at, input) : addSection(props.pageId, input, props.afterId ?? null)
      }
    />
  );
}

export function EditSection({ id }: { id: string }) {
  const section = sections.value.find((s) => s.id === id);
  if (!section) return null;
  return (
    <SectionForm
      title="Edit section"
      initial={section}
      submit="Save"
      onSubmit={(input) => updateSection(section, input)}
    />
  );
}

function SectionForm(props: {
  title: string;
  hint?: string;
  initial: SectionInput;
  suggest?: boolean;
  submit: string;
  onSubmit: (input: SectionInput) => Promise<boolean>;
}) {
  const [name, setName] = useState(props.initial.name);
  const [emoji, setEmoji] = useState(props.initial.emoji);
  const [days, setDays] = useState(props.initial.defaults.days ?? ALL_WEEKDAYS);
  const [time, setTime] = useState<HabitTime>(props.initial.defaults.time ?? { kind: "anytime" });
  const valid = cleanName(name).length > 0;

  async function submit() {
    if (!valid) return;
    // Every day and anytime are what a habit starts with anyway, so they are not stored.
    const defaults: SectionInput["defaults"] = {
      ...(days.length < 7 ? { days } : {}),
      ...(time.kind === "anytime" ? {} : { time }),
    };
    if (await props.onSubmit({ name, emoji, defaults })) closeSheet();
  }

  return (
    <Sheet title={props.title} onClose={closeSheet}>
      <form
        class="form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {props.hint && <p class="muted">{props.hint}</p>}
        <div class="field-row">
          <EmojiField value={emoji} onChange={setEmoji} />
          <NameField value={name} onChange={setName} placeholder="e.g. Before office" autoFocus />
        </div>
        {props.suggest && (
          <div class="presets">
            {SUGGESTIONS.map(([e, n]) => (
              <button
                key={n}
                type="button"
                class="chip chip-small"
                onClick={() => {
                  setEmoji(e);
                  setName(n);
                }}
              >
                {e} {n}
              </button>
            ))}
          </div>
        )}
        <WeekdayField legend="New habits here repeat on" value={days} onChange={setDays} />
        <TimeField
          legend="Time, shown in the header and given to new habits"
          value={time}
          parts={settings.value.dayParts}
          onChange={setTime}
        />
        <div class="actions sheet-actions">
          <button type="submit" class="btn btn-primary" disabled={!valid}>
            {props.submit}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

export function SectionActions({ id, date }: { id: string; date?: ISODate }) {
  const [deleting, setDeleting] = useState(false);
  const section = sections.value.find((s) => s.id === id);
  if (!section) return null;
  const { pageId, name } = section;
  const shown = date ? (h: Habit) => isPlannedOn(h, date) : undefined;
  const onlyOne = (sectionsByPage.value.get(pageId) ?? []).length === 1;
  const inside = habitsIn(habits.value, id);
  const count = `${inside.length} habit${inside.length === 1 ? "" : "s"}`;
  const remove = (withHabits: boolean) =>
    void deleteSection(section, withHabits).then((ok) => ok && closeSheet());
  const title = name === GENERAL_SECTION ? "General section" : `${section.emoji} ${name}`.trim();

  return (
    <Sheet title={title} onClose={closeSheet}>
      <p class="muted sheet-sub">
        {count}
        {section.defaults.days && ` · new habits repeat ${daysLabel(section.defaults.days)}`}
      </p>
      {deleting && inside.length === 0 && (
        <Confirm
          text={`Delete the “${name}” section?`}
          action="Delete section"
          onCancel={() => setDeleting(false)}
          onConfirm={() => remove(false)}
        />
      )}
      {deleting && inside.length > 0 && (
        <div class="danger-box" role="alert">
          <p>
            Delete the “{name}” section? What about its {count}?
          </p>
          <div class="actions">
            <button type="button" class="btn" onClick={() => setDeleting(false)}>
              Cancel
            </button>
            <button type="button" class="btn btn-danger" onClick={() => remove(true)}>
              Delete them too
            </button>
            <button type="button" class="btn btn-primary" onClick={() => remove(false)}>
              Keep the habits
            </button>
          </div>
        </div>
      )}
      {!deleting && (
        <ActionList>
          <Action
            icon="plus"
            onClick={() =>
              openSheet({ kind: "new-habit", date: date ?? today.value, sectionId: id })
            }
          >
            Add a habit here
          </Action>
          <Action icon="edit" onClick={() => openSheet({ kind: "edit-section", id })}>
            Edit name, emoji, days and time
          </Action>
          <Action
            icon="section"
            onClick={() => openSheet({ kind: "new-section", pageId, afterId: id })}
          >
            Add a section below
          </Action>
          <Action icon="up" onClick={() => void nudgeSection(id, -1, shown)}>
            Move up
          </Action>
          <Action icon="down" onClick={() => void nudgeSection(id, 1, shown)}>
            Move down
          </Action>
          {!onlyOne && (
            <Action
              icon="trash"
              danger
              onClick={() =>
                inside.length > 0 || settings.value.confirmDelete
                  ? setDeleting(true)
                  : remove(false)
              }
            >
              Delete section…
            </Action>
          )}
        </ActionList>
      )}
    </Sheet>
  );
}
