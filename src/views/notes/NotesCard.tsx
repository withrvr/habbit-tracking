import type { Scope } from "../../domain/dates";
import { findNotes } from "../../domain/notes";
import type { Note } from "../../domain/types";
import { notes } from "../../state/app";
import { openSheet } from "../../state/sheet";
import { Icon } from "../../ui/Icon";

const TITLES: Record<Scope, string> = {
  day: "Notes for this day",
  week: "Notes for this week",
  month: "Notes for this month",
};

/** The notes of the day, week or month on screen. */
export function NotesCard({ scope, periodKey }: { scope: Scope; periodKey: string }) {
  const list = findNotes(
    notes.value.filter((n) => n.key === periodKey),
    scope,
    "",
  );
  return (
    <section class="card extras" aria-label={TITLES[scope]}>
      <h3 class="section-head">
        <span class="section-name">{TITLES[scope]}</span>
        <button
          type="button"
          class="btn btn-small add-note"
          onClick={() => openSheet({ kind: "note", scope, key: periodKey })}
        >
          <Icon name="plus" size={16} /> Note
        </button>
      </h3>
      {list.length > 0 && (
        <ul class="note-list">
          {list.map((n) => (
            <NoteRow key={n.id} note={n} />
          ))}
        </ul>
      )}
    </section>
  );
}

const written = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export const NoteRow = ({ note }: { note: Note }) => (
  <li>
    <button
      type="button"
      class="note"
      onClick={() => openSheet({ kind: "note", scope: note.scope, key: note.key, id: note.id })}
    >
      <span class="note-text" dir="auto">
        {note.text}
      </span>
      <small class="muted">{written.format(new Date(note.createdAt))}</small>
    </button>
  </li>
);
