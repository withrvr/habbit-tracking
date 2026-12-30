import { useEffect, useRef, useState } from "preact/hooks";
import { periodHash } from "../../app/router";
import { periodLabel, periodOf, type Scope } from "../../domain/dates";
import { groupBy } from "../../domain/group";
import { findNotes } from "../../domain/notes";
import { notes, today } from "../../state/app";
import { openSheet } from "../../state/sheet";
import { Icon } from "../../ui/Icon";
import { NoteRow } from "./NotesCard";

const FILTERS: [Scope | "all", string][] = [
  ["all", "All"],
  ["day", "Days"],
  ["week", "Weeks"],
  ["month", "Months"],
];

/** Every note, newest first, with search. */
export default function Notes(props: { search: boolean }) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (props.search) field.current?.focus();
  }, [props.search]);
  const [scope, setScope] = useState<Scope | "all">("all");
  const [query, setQuery] = useState("");
  const found = findNotes(notes.value, scope, query);
  const groups = groupBy(found, (n) => `${n.scope}|${n.key}`);
  const newScope = scope === "all" ? "day" : scope;

  return (
    <div class="notes-view">
      <header class="sub-head">
        <h1 class="page-heading">Notes</h1>
        <button
          type="button"
          class="btn btn-small btn-primary"
          onClick={() =>
            openSheet({ kind: "note", scope: newScope, key: periodOf(newScope, today.value) })
          }
        >
          <Icon name="plus" size={16} /> Note
        </button>
      </header>
      {notes.value.length === 0 ? (
        <p class="empty muted">
          No notes yet. Write one for a day, a week or a month, here or below any day, week or
          month.
        </p>
      ) : (
        <>
          <input
            ref={field}
            type="search"
            class="search"
            dir="auto"
            value={query}
            aria-label="Search notes"
            placeholder="Search notes"
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
          <fieldset class="presets note-filter">
            <legend class="visually-hidden">Show notes of</legend>
            {FILTERS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                class={`chip chip-small ${scope === value ? "is-on" : ""}`}
                aria-pressed={scope === value}
                onClick={() => setScope(value)}
              >
                {label}
              </button>
            ))}
          </fieldset>
          {found.length === 0 && <p class="empty muted">No note matches.</p>}
          {[...groups.values()].map((list) => {
            const first = list[0];
            if (!first) return null;
            return (
              <section key={`${first.scope}|${first.key}`} class="extras">
                <h2 class="section-head">
                  <a class="section-name" href={periodHash(first.scope, first.key, today.value)}>
                    {periodLabel(first.scope, first.key)}
                  </a>
                </h2>
                <ul class="note-list">
                  {list.map((n) => (
                    <NoteRow key={n.id} note={n} />
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}
