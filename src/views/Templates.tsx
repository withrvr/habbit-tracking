import { useState } from "preact/hooks";
import { daysLabel } from "../domain/plan";
import { habitCount, TEMPLATES, type Template } from "../domain/templates";
import { timeLabel } from "../domain/times";
import { applyTemplate } from "../state/actions";
import { settings } from "../state/app";
import { Sheet } from "../ui/Sheet";
import { showToast } from "../ui/toast";

/** The list of starter templates; picking one opens its preview. */
export function TemplateList({ onApplied }: { onApplied: () => void }) {
  const [open, setOpen] = useState<Template | null>(null);
  return (
    <>
      <ul class="template-list">
        {TEMPLATES.map((t) => {
          const n = habitCount(t);
          return (
            <li key={t.id}>
              <button type="button" class="template-item" onClick={() => setOpen(t)}>
                <span class="template-emoji" aria-hidden="true">
                  {t.emoji}
                </span>
                <span class="template-text">
                  <strong>{t.name}</strong>
                  <small>
                    {n > 0 ? `${n} habits · ` : "Empty · "}
                    {t.description}
                  </small>
                </span>
                <span class="chev" aria-hidden="true">
                  ›
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {open && (
        <TemplateSheet
          template={open}
          onClose={() => setOpen(null)}
          onApplied={() => {
            setOpen(null);
            onApplied();
          }}
        />
      )}
    </>
  );
}

function TemplateSheet(props: { template: Template; onClose: () => void; onApplied: () => void }) {
  const t = props.template;
  const all = t.sections.flatMap((s, si) => s.habits.map((_, hi) => `${si}:${hi}`));
  const [keep, setKeep] = useState(new Set(all));

  const toggle = (k: string) => {
    const next = new Set(keep);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setKeep(next);
  };

  async function apply() {
    const page = await applyTemplate(t, keep);
    if (!page) return;
    showToast({
      text: `Added the “${page.name}” page${keep.size ? ` with ${keep.size} habits` : ""}.`,
    });
    props.onApplied();
  }

  return (
    <Sheet title={`${t.emoji} ${t.name}`} onClose={props.onClose}>
      <p class="muted">{t.description} Keep only the habits you want; you can edit them later.</p>
      {all.length > 0 && (
        <div class="actions start">
          <button type="button" class="btn btn-small" onClick={() => setKeep(new Set(all))}>
            Select all
          </button>
          <button type="button" class="btn btn-small" onClick={() => setKeep(new Set())}>
            Select none
          </button>
        </div>
      )}
      <div class="template-preview">
        {t.sections.map((s, si) => (
          <section key={s.name}>
            <h3 class="section-title">
              {s.emoji} {s.name}
            </h3>
            {s.habits.length === 0 && <p class="muted small">Add your own habits here.</p>}
            {s.habits.map((h, hi) => {
              const k = `${si}:${hi}`;
              return (
                <label key={k} class="check-line">
                  <input type="checkbox" checked={keep.has(k)} onChange={() => toggle(k)} />
                  <span>
                    {h.emoji} {h.name}
                    <small class="muted">
                      {h.plan?.days && ` · ${daysLabel(h.plan.days)}`}
                      {h.plan?.time &&
                        ` · ${timeLabel({ time: h.plan.time }, settings.value.dayParts)}`}
                    </small>
                  </span>
                </label>
              );
            })}
          </section>
        ))}
      </div>
      <div class="actions">
        <button
          type="button"
          class="btn btn-primary"
          onClick={() => void apply()}
          disabled={all.length > 0 && keep.size === 0}
        >
          {all.length === 0
            ? "Add page"
            : `Add page with ${keep.size} habit${keep.size === 1 ? "" : "s"}`}
        </button>
      </div>
    </Sheet>
  );
}
