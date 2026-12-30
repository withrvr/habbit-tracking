import { useState } from "preact/hooks";
import { addDays, FIRST_DATE, LAST_DATE } from "../../domain/dates";
import { cleanName } from "../../domain/factory";
import { deleteTodo, updateTodo } from "../../state/actions";
import { today, todos } from "../../state/app";
import { closeSheet } from "../../state/sheet";
import { Sheet } from "../../ui/Sheet";

export function TodoSheet({ id }: { id: string }) {
  const todo = todos.value.find((t) => t.id === id);
  const [text, setText] = useState(todo?.text ?? "");
  const [date, setDate] = useState(todo?.date ?? today.value);
  if (!todo) return null;
  const valid = cleanName(text).length > 0;
  const quick = [
    ["Today", today.value],
    ["Tomorrow", addDays(today.value, 1)],
  ] as const;
  return (
    <Sheet title="Edit to-do" onClose={closeSheet}>
      <form
        class="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) void updateTodo(todo, { text, date }).then((ok) => ok && closeSheet());
        }}
      >
        <label class="field">
          <span>To-do</span>
          <input
            value={text}
            dir="auto"
            maxLength={200}
            onInput={(e) => setText(e.currentTarget.value)}
          />
        </label>
        <label class="field">
          <span>Day</span>
          <input
            type="date"
            min={FIRST_DATE}
            max={LAST_DATE}
            value={date}
            onInput={(e) => e.currentTarget.value && setDate(e.currentTarget.value)}
          />
        </label>
        <div class="presets">
          {quick.map(([label, value]) => (
            <button
              key={label}
              type="button"
              class={`chip chip-small ${date === value ? "is-on" : ""}`}
              aria-pressed={date === value}
              onClick={() => setDate(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <div class="actions sheet-actions">
          <button
            type="button"
            class="btn btn-danger"
            onClick={() => void deleteTodo(todo).then(closeSheet)}
          >
            Delete
          </button>
          <button type="submit" class="btn btn-primary" disabled={!valid}>
            Save
          </button>
        </div>
      </form>
    </Sheet>
  );
}
