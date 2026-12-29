import type { ComponentChildren } from "preact";
import { useId } from "preact/hooks";
import { goalMax } from "../domain/plan";
import { toMinutes } from "../domain/times";
import type { DayPart, Goal, HabitTime, HHMM } from "../domain/types";

/** The fields that describe when and how often a habit is done. */

export function Choices<T extends string | number>(props: {
  legend: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
  children?: ComponentChildren;
}) {
  return (
    <fieldset class="field">
      <legend>{props.legend}</legend>
      <div class="segmented">
        {props.options.map(([value, label]) => (
          <button
            key={value}
            type="button"
            class={value === props.value ? "is-on" : ""}
            aria-pressed={value === props.value}
            onClick={() => props.onChange(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {props.children}
    </fieldset>
  );
}

export function Stepper(props: {
  label: string;
  value: number;
  max: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  const { value, max } = props;
  const id = useId();
  const set = (n: number) => props.onChange(Math.min(max, Math.max(1, n)));
  return (
    <div class="stepper-line">
      <span id={id}>{props.label}</span>
      <span class="stepper">
        <button
          type="button"
          aria-label={`Less: ${props.label}`}
          disabled={value <= 1}
          onClick={() => set(value - 1)}
        >
          −
        </button>
        <output aria-labelledby={id}>{value}</output>
        <button
          type="button"
          aria-label={`More: ${props.label}`}
          disabled={value >= max}
          onClick={() => set(value + 1)}
        >
          +
        </button>
      </span>
      {props.unit && <span class="muted">{props.unit}</span>}
    </div>
  );
}

export function TimeInput(props: { label: string; value: HHMM; onChange: (time: HHMM) => void }) {
  return (
    <label class="time-input">
      <span>{props.label}</span>
      <input
        type="time"
        required
        value={props.value}
        onInput={(e) => {
          // Empty while it is being typed.
          if (e.currentTarget.value) props.onChange(e.currentTarget.value);
        }}
      />
    </label>
  );
}

const KINDS = [
  ["anytime", "Anytime"],
  ["part", "Part"],
  ["at", "At"],
  ["window", "Range"],
] as const;

/** Anytime, a part of the day, at a time, or between two times. */
export function TimeField(props: {
  legend: string;
  value: HabitTime;
  parts: DayPart[];
  onChange: (time: HabitTime) => void;
}) {
  const { value, parts, onChange } = props;
  function choose(kind: HabitTime["kind"]) {
    if (kind === value.kind) return;
    const start =
      value.kind === "at" ? value.time : value.kind === "window" ? value.start : "08:00";
    if (kind === "anytime") onChange({ kind });
    else if (kind === "part") onChange({ kind, partId: parts[0]?.id ?? "" });
    else if (kind === "at") onChange({ kind, time: start });
    else onChange({ kind, start, end: addMinutes(start, 60) });
  }
  return (
    <Choices
      legend={props.legend}
      value={value.kind}
      options={KINDS.filter(([kind]) => kind !== "part" || parts.length > 0)}
      onChange={choose}
    >
      {value.kind === "part" && (
        <div class="presets">
          {parts.map((p) => (
            <button
              key={p.id}
              type="button"
              class={`chip chip-small ${p.id === value.partId ? "is-on" : ""}`}
              aria-pressed={p.id === value.partId}
              onClick={() => onChange({ kind: "part", partId: p.id })}
            >
              {p.emoji} {p.name}
            </button>
          ))}
        </div>
      )}
      {value.kind === "at" && (
        <div class="times">
          <TimeInput
            label="At"
            value={value.time}
            onChange={(time) => onChange({ kind: "at", time })}
          />
        </div>
      )}
      {value.kind === "window" && (
        <div class="times">
          <TimeInput
            label="From"
            value={value.start}
            onChange={(start) => onChange({ ...value, start })}
          />
          <TimeInput label="To" value={value.end} onChange={(end) => onChange({ ...value, end })} />
          {toMinutes(value.end) <= toMinutes(value.start) && (
            <small class="hint">Ends the next day.</small>
          )}
        </div>
      )}
    </Choices>
  );
}

export function addMinutes(time: HHMM, by: number): HHMM {
  const total = (toMinutes(time) + by) % (24 * 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

export const MAX_DOSES = 12;

/** Times a day, each with its own time if wanted. */
export function DosesField(props: {
  doses: number;
  doseTimes?: HHMM[];
  onChange: (patch: { doses: number; doseTimes?: HHMM[] }) => void;
}) {
  const { doses, doseTimes, onChange } = props;
  /** Keeps the times there are; new ones are spread over the day, each a time of its own. */
  const spread = (n: number, from: HHMM[] = []) => {
    const even = Array.from({ length: n }, (_, i) =>
      addMinutes("08:00", Math.round((i * 720) / Math.max(1, n - 1))),
    );
    const free = even.filter((t) => !from.includes(t));
    return [...from.slice(0, n), ...free.slice(0, Math.max(0, n - from.length))].sort();
  };
  return (
    <fieldset class="field">
      <legend>How many times a day</legend>
      <Stepper
        label="Times a day"
        value={doses}
        max={MAX_DOSES}
        onChange={(n) =>
          onChange({ doses: n, doseTimes: doseTimes && n > 1 ? spread(n, doseTimes) : undefined })
        }
      />
      {doses > 1 && (
        <label class="check-line">
          <input
            type="checkbox"
            checked={doseTimes !== undefined}
            onChange={() => onChange({ doses, doseTimes: doseTimes ? undefined : spread(doses) })}
          />
          <span>A time for each</span>
        </label>
      )}
      {doseTimes && (
        <div class="times">
          {doseTimes.map((time, i) => (
            <TimeInput
              key={i}
              label={`${i + 1}.`}
              value={time}
              onChange={(t) => onChange({ doses, doseTimes: doseTimes.with(i, t) })}
            />
          ))}
        </div>
      )}
    </fieldset>
  );
}

const PERIODS = [
  ["day", "Daily"],
  ["week", "Weekly"],
  ["month", "Monthly"],
] as const;

export function GoalField(props: {
  value: Goal;
  /** Planned weekdays in a week. */
  days: number;
  onChange: (goal: Goal) => void;
}) {
  const { period, target } = props.value;
  const max = goalMax(period, props.days);
  return (
    <Choices
      legend="Goal"
      value={period}
      options={PERIODS}
      onChange={(p) =>
        props.onChange({
          period: p,
          target:
            p === "day" ? 1 : p === "week" ? Math.min(3, props.days) : Math.min(12, props.days * 4),
        })
      }
    >
      {period === "day" && <small class="hint">Every day it is planned.</small>}
      {period !== "day" && (
        <>
          <Stepper
            label="Goal"
            value={Math.min(target, max)}
            max={max}
            unit={`day${Math.min(target, max) === 1 ? "" : "s"} a ${period}`}
            onChange={(n) => props.onChange({ period, target: n })}
          />
          <small class="hint">
            A day without it is no miss while the goal can still be reached.
          </small>
        </>
      )}
    </Choices>
  );
}
