import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { type Pick, togglePick } from "../../domain/analysis";
import { earlier, FIRST_DATE, periodOf } from "../../domain/dates";
import { type DateRange, type RangeKey, resolveRange, shiftRange } from "../../domain/ranges";
import type { ISODate, Page, Section } from "../../domain/types";
import { activePages, pages, sections, sectionsByPage, today } from "../../state/app";
import { Icon } from "../../ui/Icon";
import { Sheet } from "../../ui/Sheet";

/** The range an address asks for, or `otherwise` when it makes no sense. */
export function rangeOr(key: RangeKey, otherwise: RangeKey): { key: RangeKey; range: DateRange } {
  const range = resolveRange(key, today.value);
  if (range) return { key, range };
  const spare = resolveRange(otherwise, today.value);
  if (!spare) throw new Error(`Not a range: ${otherwise}`);
  return { key: otherwise, range: spare };
}

const CHOICES: RangeKey[] = [
  "week",
  "week-1",
  "month",
  "month-1",
  "year",
  "year-1",
  "7d",
  "30d",
  "90d",
  "365d",
];

/** ‹ This week › with every other choice behind its name. */
export function RangeBar(props: {
  label: string;
  value: RangeKey;
  onChange: (key: RangeKey) => void;
}) {
  const { value, onChange } = props;
  const [open, setOpen] = useState(false);
  const { range } = rangeOr(value, "30d");
  const previous = shiftRange(value, -1);
  const next = shiftRange(value, 1);
  const after = resolveRange(next, today.value);
  const canGoOn = next !== value && after !== null && after.from <= today.value;
  return (
    <div class="range-bar">
      <button
        type="button"
        class="icon-btn"
        aria-label={`${props.label}: earlier`}
        disabled={!resolveRange(previous, today.value)}
        onClick={() => onChange(previous)}
      >
        <Icon name="left" />
      </button>
      <button type="button" class="day-title" onClick={() => setOpen(true)}>
        <span class="visually-hidden">
          {props.label}: {range.name}, {range.dates}. Change
        </span>
        <strong aria-hidden="true">{range.name}</strong>
        <small aria-hidden="true">
          {range.name === range.dates ? "Chosen dates" : range.dates}
        </small>
      </button>
      <button
        type="button"
        class="icon-btn"
        aria-label={`${props.label}: later`}
        disabled={!canGoOn}
        onClick={() => onChange(next)}
      >
        <Icon name="right" />
      </button>
      {open && (
        <RangeSheet
          title={props.label}
          value={value}
          onClose={() => setOpen(false)}
          onChange={(key) => {
            setOpen(false);
            onChange(key);
          }}
        />
      )}
    </div>
  );
}

function RangeSheet(props: {
  title: string;
  value: RangeKey;
  onChange: (key: RangeKey) => void;
  onClose: () => void;
}) {
  const { range } = rangeOr(props.value, "30d");
  const now = today.value;
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(earlier(range.to, now));
  const custom = `${from}..${to}`;
  const valid = resolveRange(custom, now) !== null;
  return (
    <Sheet title={props.title} onClose={props.onClose}>
      <div class="presets">
        {CHOICES.map((key) => (
          <button
            key={key}
            type="button"
            class={`chip chip-small ${key === props.value ? "is-on" : ""}`}
            aria-pressed={key === props.value}
            onClick={() => props.onChange(key)}
          >
            {resolveRange(key, now)?.name}
          </button>
        ))}
      </div>
      <PeriodField type="week" label="A week" value={range.to} onChange={props.onChange} />
      <PeriodField type="month" label="A month" value={range.to} onChange={props.onChange} />
      <form
        class="range-custom"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) props.onChange(custom);
        }}
      >
        <label>
          From
          <input
            type="date"
            min={FIRST_DATE}
            max={now}
            value={from}
            onInput={(e) => setFrom(e.currentTarget.value as ISODate)}
          />
        </label>
        <label>
          To
          <input
            type="date"
            min={FIRST_DATE}
            max={now}
            value={to}
            onInput={(e) => setTo(e.currentTarget.value as ISODate)}
          />
        </label>
        <button type="submit" class="btn btn-primary" disabled={!valid}>
          Show
        </button>
      </form>
      {!valid && <p class="hint">“From” must not be after “To”.</p>}
    </Sheet>
  );
}

/** Typing goes through many values ("1" on the way to "12"), so it is taken only when asked. */
function PeriodField(props: {
  type: "week" | "month";
  label: string;
  value: ISODate;
  onChange: (key: RangeKey) => void;
}) {
  const { type, label } = props;
  const now = today.value;
  const [key, setKey] = useState(periodOf(type, earlier(props.value, now)));
  const valid = resolveRange(key, now) !== null;
  return (
    <form
      class="range-custom"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) props.onChange(key);
      }}
    >
      <label>
        {label}
        <input
          type={type}
          max={periodOf(type, now)}
          value={key}
          onInput={(e) => setKey(e.currentTarget.value)}
        />
      </label>
      <button type="submit" class="btn" aria-label={`Show: ${label}`} disabled={!valid}>
        Show
      </button>
    </form>
  );
}

/** What the filter is on, in words. */
export function picksLabel(picks: readonly Pick[]): string {
  const name = (list: (Page | Section)[], id: string) => {
    const it = list.find((x) => x.id === id);
    return it && `${it.emoji} ${it.name}`.trim();
  };
  const names = picks.flatMap(
    (p) => name(p.startsWith("p.") ? pages.value : sections.value, p.slice(2)) ?? [],
  );
  if (picks.length === 0) return "Whole day";
  if (names.length === 0) return "Deleted page";
  return names.length > 2 ? `${names[0]} and ${names.length - 1} more` : names.join(" and ");
}

/** Whole day, or some pages and sections. */
export function ScopeButton(props: { picks: Pick[]; onChange: (picks: Pick[]) => void }) {
  const { picks, onChange } = props;
  const [open, setOpen] = useState(false);
  const isOn = (p: Pick) => picks.includes(p);
  /** A page's only section is the page itself. */
  const inner = (pageId: string) => {
    const list = sectionsByPage.value.get(pageId) ?? [];
    return list.length > 1 ? list : [];
  };
  const Row = (row: { pick: Pick; on: boolean; class?: string; children: ComponentChildren }) => (
    <label class={`check-line ${row.class ?? ""}`}>
      <input
        type="checkbox"
        checked={row.on}
        onChange={() => onChange(togglePick(picks, row.pick, sections.value))}
      />
      <span dir="auto">{row.children}</span>
    </label>
  );
  return (
    <>
      <button
        type="button"
        class={`chip scope-chip ${picks.length > 0 ? "is-on" : ""}`}
        aria-label={`Filter: ${picksLabel(picks)}. Change`}
        onClick={() => setOpen(true)}
      >
        <span>{picksLabel(picks)}</span> <Icon name="chevron" size={16} />
      </button>
      {open && (
        <Sheet title="Show only" onClose={() => setOpen(false)}>
          <label class="check-line">
            <input type="checkbox" checked={picks.length === 0} onChange={() => onChange([])} />
            <span>Whole day</span>
          </label>
          {activePages.value.map((p) => (
            <div key={p.id}>
              <Row pick={`p.${p.id}`} on={isOn(`p.${p.id}`)}>
                {p.emoji} {p.name}
              </Row>
              {inner(p.id).map((s) => (
                <Row
                  key={s.id}
                  class="is-inner"
                  pick={`s.${s.id}`}
                  on={isOn(`p.${p.id}`) || isOn(`s.${s.id}`)}
                >
                  {s.emoji} {s.name}
                </Row>
              ))}
            </div>
          ))}
          <button type="button" class="btn btn-primary btn-block" onClick={() => setOpen(false)}>
            Done
          </button>
        </Sheet>
      )}
    </>
  );
}
