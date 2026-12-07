import { useState } from "preact/hooks";
import { cleanName, firstGrapheme, GENERAL_SECTION } from "../domain/factory";
import { HABIT_COLORS, type Habit, type ISODate } from "../domain/types";
import {
  activePages,
  addHabit,
  deleteHabit,
  entries,
  sectionsByPage,
  today,
  updateHabit,
} from "../state/app";
import { Sheet } from "../ui/Sheet";
import { showToast } from "../ui/toast";

const QUICK_EMOJI = [
  "⏰",
  "☕",
  "🍎",
  "🏋️",
  "🥛",
  "🥤",
  "🧴",
  "🏢",
  "🪜",
  "🥚",
  "💊",
  "📰",
  "🥣",
  "🌰",
  "😴",
  "💻",
  "📖",
  "🎓",
  "🚶",
  "💧",
  "🧘",
  "🏃",
  "📝",
  "🙏",
];

type Props =
  | { mode: "add"; sectionId: string | null; date: ISODate; onClose: () => void }
  | { mode: "edit"; habit: Habit; onClose: () => void };

export function HabitSheet(props: Props) {
  const editing = props.mode === "edit" ? props.habit : null;
  const [name, setName] = useState(editing?.name ?? "");
  const [emoji, setEmoji] = useState(editing?.emoji ?? "");
  const [color, setColor] = useState<string>(editing?.color ?? "green");
  const [sectionId, setSectionId] = useState<string | null>(
    editing?.sectionId ?? (props.mode === "add" ? props.sectionId : null),
  );
  const [startDate, setStartDate] = useState(editing?.startDate ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pageList = activePages.value;
  const hasSections = pageList.some((p) => (sectionsByPage.value.get(p.id) ?? []).length > 0);
  const valid = cleanName(name).length > 0;

  async function submit(keepOpen: boolean) {
    if (!valid) {
      setError("Give the habit a name.");
      return;
    }
    if (editing) {
      if (startDate && startDate > today.value) {
        setError("The start date cannot be in the future.");
        return;
      }
      const ok = await updateHabit(editing, {
        name,
        emoji,
        color,
        sectionId: sectionId ?? editing.sectionId,
        startDate: startDate || editing.startDate,
      });
      if (ok) props.onClose();
      return;
    }
    if (props.mode !== "add") return;
    const habit = await addHabit({ name, emoji, color, sectionId }, props.date);
    if (!habit) return;
    if (keepOpen) {
      setName("");
      setEmoji("");
      setSectionId(habit.sectionId);
      setColor(
        HABIT_COLORS[(HABIT_COLORS.indexOf(color as never) + 1) % HABIT_COLORS.length] ?? "green",
      );
      showToast({ text: `Added “${habit.name}”.` }, 2000);
    } else {
      props.onClose();
    }
  }

  async function remove() {
    if (!editing) return;
    const result = await deleteHabit(editing);
    if (!result) return;
    props.onClose();
    showToast(
      { text: `Deleted “${editing.name}”.`, action: { label: "Undo", run: result.undo } },
      6000,
    );
  }

  const ticks = editing
    ? [...entries.value.values()].filter((e) => e.habitId === editing.id).length
    : 0;

  return (
    <Sheet title={editing ? "Edit habit" : "New habit"} onClose={props.onClose}>
      <form
        class="form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(false);
        }}
      >
        <div class="field-row">
          <label class="field emoji-field">
            <span>Emoji</span>
            <input
              value={emoji}
              inputMode="text"
              aria-label="Emoji"
              placeholder="🙂"
              onInput={(e) => setEmoji(firstGrapheme(e.currentTarget.value))}
            />
          </label>
          <label class="field grow">
            <span>Name</span>
            <input
              value={name}
              autoFocus={!editing}
              maxLength={80}
              placeholder="e.g. Walk 30 minutes"
              onInput={(e) => {
                setName(e.currentTarget.value);
                setError(null);
              }}
            />
          </label>
        </div>

        <fieldset class="emoji-grid">
          <legend class="visually-hidden">Quick emoji</legend>
          {QUICK_EMOJI.map((em) => (
            <button
              key={em}
              type="button"
              class={`emoji-pick ${em === emoji ? "is-on" : ""}`}
              onClick={() => setEmoji(em)}
            >
              {em}
            </button>
          ))}
        </fieldset>

        <fieldset class="field">
          <legend>Colour</legend>
          <div class="swatches">
            {HABIT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                class={`swatch c-${c} ${c === color ? "is-on" : ""}`}
                aria-label={c}
                aria-pressed={c === color}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
        </fieldset>

        {hasSections && (
          <label class="field">
            <span>Page and section</span>
            <select
              value={sectionId ?? ""}
              onChange={(e) => setSectionId(e.currentTarget.value || null)}
            >
              {pageList.map((p) => (
                <optgroup key={p.id} label={`${p.emoji} ${p.name}`}>
                  {(sectionsByPage.value.get(p.id) ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name === GENERAL_SECTION
                        ? `${p.name}`
                        : `${p.name} › ${s.emoji} ${s.name}`}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
        )}

        {editing && (
          <label class="field">
            <span>Tracked from</span>
            <input
              type="date"
              value={startDate}
              max={today.value}
              onInput={(e) => setStartDate(e.currentTarget.value)}
            />
            <small class="hint">
              Days before this are not counted. Set it earlier to fill in past days.
            </small>
          </label>
        )}

        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}

        <div class="actions">
          {!editing && (
            <button type="button" class="btn" disabled={!valid} onClick={() => void submit(true)}>
              Add another
            </button>
          )}
          <button type="submit" class="btn btn-primary" disabled={!valid}>
            {editing ? "Save" : "Add"}
          </button>
        </div>

        {editing &&
          (confirmDelete ? (
            <div class="danger-box" role="alert">
              <p>
                Delete “{editing.name}”
                {ticks > 0 ? ` and its ${ticks} tick${ticks === 1 ? "" : "s"}` : ""}?
              </p>
              <div class="actions">
                <button type="button" class="btn" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </button>
                <button type="button" class="btn btn-danger" onClick={() => void remove()}>
                  Delete
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              class="btn btn-link-danger"
              onClick={() => setConfirmDelete(true)}
            >
              Delete habit…
            </button>
          ))}
      </form>
    </Sheet>
  );
}
