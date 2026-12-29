import { useEffect, useRef, useState } from "preact/hooks";
import { periodLabel, type Scope } from "../../domain/dates";
import { newId } from "../../domain/factory";
import type { Note } from "../../domain/types";
import { deleteNote, saveNote } from "../../state/actions";
import { notes, nowISO } from "../../state/app";
import { closeSheet } from "../../state/sheet";
import { Icon } from "../../ui/Icon";
import { Sheet } from "../../ui/Sheet";

/**
 * Write or change a note. There is no way to lose one: it is saved when the sheet closes, and
 * when the app goes to the background. Emptying a note deletes it, with Undo.
 */
export function NoteSheet(props: { scope: Scope; noteKey: string; id?: string }) {
  const stored = () => notes.value.find((n) => n.id === id);
  const [id] = useState(() => props.id ?? newId());
  const [text, setText] = useState(() => stored()?.text ?? "");
  const latest = useRef(text);
  latest.current = text;

  useEffect(() => {
    const save = () => {
      const old = stored();
      const trimmed = latest.current.trim();
      if (!trimmed || trimmed === old?.text) return;
      const now = nowISO();
      const base: Omit<Note, "text" | "updatedAt"> = old ?? {
        id,
        scope: props.scope,
        key: props.noteKey,
        createdAt: now,
      };
      void saveNote({ ...base, text: trimmed, updatedAt: now });
    };
    const onHide = () => document.visibilityState === "hidden" && save();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      const old = stored();
      if (old && !latest.current.trim()) void deleteNote(old);
      else save();
    };
  }, []);

  return (
    <Sheet title={periodLabel(props.scope, props.noteKey)} onClose={closeSheet}>
      <form
        class="form"
        onSubmit={(e) => {
          e.preventDefault();
          closeSheet();
        }}
      >
        <textarea
          class="note-input"
          dir="auto"
          rows={7}
          autoFocus
          aria-label="Note"
          placeholder="Write anything. It saves by itself."
          value={text}
          onInput={(e) => setText(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) closeSheet();
          }}
        />
        <div class="actions sheet-actions">
          {props.id && (
            <button
              type="button"
              class="btn btn-danger"
              onClick={() => {
                latest.current = "";
                closeSheet();
              }}
            >
              <Icon name="trash" size={18} /> Delete
            </button>
          )}
          <button type="submit" class="btn btn-primary">
            Done
          </button>
        </div>
      </form>
    </Sheet>
  );
}
