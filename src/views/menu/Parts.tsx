import { useState } from "preact/hooks";
import { cleanName, newId } from "../../domain/factory";
import type { DayPart } from "../../domain/types";
import { deletePart } from "../../state/actions";
import { saveSettings, settings } from "../../state/app";
import { EmojiField, NameField } from "../../ui/forms/fields";
import { TimeInput } from "../../ui/forms/planFields";
import { Icon } from "../../ui/Icon";
import { SubPage } from "../../ui/SubPage";

/** The parts of the day a habit can be planned in (PRODUCT §11). Every change saves itself. */
export default function Parts() {
  const parts = settings.value.dayParts;
  const save = (dayParts: DayPart[]) => void saveSettings({ dayParts });
  const change = (id: string, patch: Partial<DayPart>) =>
    save(parts.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  return (
    <SubPage title="Parts of the day">
      <p class="muted">
        A habit planned for a part is due while that part lasts. Changes here move those habits too.
      </p>
      {parts.map((p) => (
        <section key={p.id} class="card menu-card part" aria-label={p.name}>
          <div class="field-row">
            <EmojiField value={p.emoji} onChange={(emoji) => change(p.id, { emoji })} />
            <PartName part={p} onChange={(name) => change(p.id, { name })} />
          </div>
          <div class="times">
            <TimeInput label="From" value={p.start} onChange={(start) => change(p.id, { start })} />
            <TimeInput label="To" value={p.end} onChange={(end) => change(p.id, { end })} />
            <button
              type="button"
              class="icon-btn part-delete"
              aria-label={`Delete ${p.name}`}
              onClick={() => void deletePart(p)}
            >
              <Icon name="trash" size={20} />
            </button>
          </div>
        </section>
      ))}
      <button
        type="button"
        class="add-row"
        onClick={() =>
          save([
            ...parts,
            { id: newId(), name: "New part", emoji: "", start: "12:00", end: "13:00" },
          ])
        }
      >
        <Icon name="plus" size={18} /> Add a part
      </button>
    </SubPage>
  );
}

/** Saves while typing, but never an empty name: leaving the field empty brings the old one back. */
function PartName({ part, onChange }: { part: DayPart; onChange: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div class="grow" onFocusOut={() => setDraft(null)}>
      <NameField
        value={draft ?? part.name}
        onChange={(name) => {
          setDraft(name);
          if (cleanName(name)) onChange(cleanName(name));
        }}
      />
    </div>
  );
}
