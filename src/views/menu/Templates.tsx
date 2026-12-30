import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { downloadContent } from "../../app/backup";
import { templateFileName } from "../../domain/backup";
import { daysLabel } from "../../domain/plan";
import { habitCount, TEMPLATES } from "../../domain/templates";
import { timeLabel } from "../../domain/times";
import type { Template } from "../../domain/types";
import { applyTemplate, deleteTemplate } from "../../state/actions";
import { settings } from "../../state/app";
import { Sheet } from "../../ui/Sheet";
import { showToast } from "../../ui/toast";

/** The templates to pick from: your own first. Picking one opens its preview. */
export default function TemplateList({ onApplied }: { onApplied: () => void }) {
  const [open, setOpen] = useState<Template | null>(null);
  const own = settings.value.templates;
  const close = () => setOpen(null);
  return (
    <>
      {own.length > 0 && <h2 class="list-title">Your templates</h2>}
      <Items list={own} onOpen={setOpen} />
      {own.length > 0 && <h2 class="list-title">Ready made</h2>}
      <Items list={TEMPLATES} onOpen={setOpen} />
      {open && (
        <TemplateSheet
          template={open}
          own={own.includes(open)}
          onClose={close}
          onApplied={() => {
            close();
            onApplied();
          }}
        />
      )}
    </>
  );
}

const Items = ({ list, onOpen }: { list: Template[]; onOpen: (t: Template) => void }) => (
  <ul class="template-list">
    {list.map((t) => {
      const n = habitCount(t);
      return (
        <li key={t.id}>
          <button type="button" class="template-item" onClick={() => onOpen(t)}>
            <span class="template-emoji" aria-hidden="true">
              {t.emoji}
            </span>
            <span class="template-text">
              <strong>{t.name}</strong>
              <small>
                {n > 0 ? `${n} habit${n === 1 ? "" : "s"} · ` : "Empty · "}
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
);

export function TemplateSheet(props: {
  template: Template;
  /** Saved here, so it can be shared as a file or deleted. */
  own?: boolean;
  onClose: () => void;
  onApplied: () => void;
  children?: ComponentChildren;
}) {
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
      {props.children}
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
      {props.own && (
        <div class="actions start">
          <button
            type="button"
            class="btn btn-small"
            onClick={() =>
              downloadContent({ kind: "template", template: t }, templateFileName(t.name))
            }
          >
            Save as a file
          </button>
          <button
            type="button"
            class="btn btn-small btn-danger"
            onClick={() => {
              void deleteTemplate(t);
              props.onClose();
            }}
          >
            Delete template
          </button>
        </div>
      )}
      <div class="template-preview">
        {t.sections.map((s, si) => (
          <section key={si}>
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
                      {[
                        h.plan?.days && daysLabel(h.plan.days),
                        h.plan?.time && timeLabel({ time: h.plan.time }, settings.value),
                      ]
                        .filter(Boolean)
                        .map((fact) => ` · ${fact}`)}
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
