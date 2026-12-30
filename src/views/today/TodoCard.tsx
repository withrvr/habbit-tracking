import { signal } from "@preact/signals";
import type { ISODate, Todo } from "../../domain/types";
import {
  addTodo,
  bringTodosToToday,
  leaveOldTodos,
  openFromBefore,
  updateTodo,
} from "../../state/actions";
import { today, todos } from "../../state/app";
import { openSheet } from "../../state/sheet";
import { MoreButton } from "../../ui/drag/moving";
import { Icon } from "../../ui/Icon";

/** What was typed but not added yet, for each day: it neither moves to another day nor gets lost. */
const drafts = signal<Record<ISODate, string>>({});

/** One-day to-dos: extra things for this day only. They never touch the habit score. */
export function TodoCard({ date }: { date: ISODate }) {
  const text = drafts.value[date] ?? "";
  const setText = (next: string) => {
    drafts.value = { ...drafts.value, [date]: next };
  };
  const list = todos.value.filter((t) => t.date === date).sort((a, b) => a.order - b.order);
  const old = date === today.value ? openFromBefore() : [];
  return (
    <section class="card extras" aria-label="To-dos">
      <h3 class="section-head">
        <span class="section-name">To-dos</span>
        {list.length > 0 && (
          <span class="muted small score">
            {list.filter((t) => t.done).length}/{list.length}
          </span>
        )}
      </h3>
      {old.length > 0 && (
        <div class="notice old-todos">
          <span>
            {old.length === 1 ? `“${old[0]?.text}” is` : `${old.length} to-dos are`} still open from
            before.
          </span>
          <div class="actions">
            <button type="button" class="btn btn-small" onClick={() => void leaveOldTodos()}>
              Leave
            </button>
            <button
              type="button"
              class="btn btn-small btn-primary"
              onClick={() => void bringTodosToToday()}
            >
              Move to today
            </button>
          </div>
        </div>
      )}
      <ul class="todo-list">
        {list.map((t) => (
          <TodoRow key={t.id} todo={t} />
        ))}
      </ul>
      <form
        class="todo-add"
        onSubmit={(e) => {
          e.preventDefault();
          // Cleared before it is saved: the next to-do may already be on its way.
          setText("");
          void addTodo(date, text).then((ok) => ok || drafts.value[date] || setText(text));
        }}
      >
        <Icon name="plus" size={18} />
        <input
          value={text}
          dir="auto"
          maxLength={200}
          enterkeyhint="done"
          aria-label="Add a to-do for this day"
          placeholder="Add a to-do"
          onInput={(e) => setText(e.currentTarget.value)}
        />
        {text.trim() && (
          <button type="submit" class="btn btn-small">
            Add
          </button>
        )}
      </form>
    </section>
  );
}

const TodoRow = ({ todo }: { todo: Todo }) => (
  <li class={`todo ${todo.done ? "is-done" : ""}`}>
    <button
      type="button"
      class="todo-tick"
      aria-pressed={todo.done}
      onClick={() => void updateTodo(todo, { done: !todo.done })}
    >
      <span class="todo-box" aria-hidden="true">
        {todo.done && <Icon name="check" size={16} />}
      </span>
      <span dir="auto">{todo.text}</span>
    </button>
    <MoreButton label={todo.text} onClick={() => openSheet({ kind: "todo", id: todo.id })} />
  </li>
);
