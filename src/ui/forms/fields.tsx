import { weekOrder } from "../../domain/dates";
import { lastGrapheme } from "../../domain/factory";
import { DAY_PRESETS } from "../../domain/plan";
import { HABIT_COLORS, type Weekday } from "../../domain/types";
import { settings } from "../../state/app";

/** One emoji, any from the phone or PC keyboard. Typing a new one replaces the old one. */
export function EmojiField(props: { value: string; onChange: (emoji: string) => void }) {
  return (
    <label class="field emoji-field">
      <span>Emoji</span>
      <input
        value={props.value}
        inputMode="text"
        aria-label="Emoji, any from your keyboard"
        placeholder="🙂"
        onFocus={(e) => e.currentTarget.select()}
        onInput={(e) => {
          const g = lastGrapheme(e.currentTarget.value);
          e.currentTarget.value = g;
          props.onChange(g);
        }}
      />
    </label>
  );
}

export function NameField(props: {
  value: string;
  onChange: (name: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  return (
    <label class="field grow">
      <span>Name</span>
      <input
        value={props.value}
        dir="auto"
        autoFocus={props.autoFocus}
        maxLength={80}
        placeholder={props.placeholder}
        onInput={(e) => props.onChange(e.currentTarget.value)}
      />
    </label>
  );
}

/** The colour of a habit. Not asked for while one colour stands for everything. */
export function ColorField(props: { value: string; onChange: (color: string) => void }) {
  if (!settings.value.habitColors) return null;
  return (
    <fieldset class="field">
      <legend>Colour</legend>
      <div class="swatches">
        {HABIT_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            class={`swatch c-${c} ${c === props.value ? "is-on" : ""}`}
            aria-label={c}
            aria-pressed={c === props.value}
            onClick={() => props.onChange(c)}
          />
        ))}
      </div>
    </fieldset>
  );
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** The seven weekdays as switches, with presets. At least one day always stays on. */
export function WeekdayField(props: {
  legend: string;
  value: Weekday[];
  onChange: (days: Weekday[]) => void;
}) {
  const on = new Set(props.value);
  const same = (days: readonly number[]) =>
    days.length === on.size && days.every((d) => on.has(d as Weekday));
  const toggle = (d: Weekday) => {
    const next = on.has(d) ? props.value.filter((x) => x !== d) : [...props.value, d].sort();
    if (next.length > 0) props.onChange(next);
  };
  return (
    <fieldset class="field">
      <legend>{props.legend}</legend>
      <div class="weekdays">
        {weekOrder().map((d) => (
          <button
            key={d}
            type="button"
            class={on.has(d) ? "is-on" : ""}
            aria-label={DAYS[d]}
            aria-pressed={on.has(d)}
            onClick={() => toggle(d)}
          >
            {DAYS[d]?.[0]}
          </button>
        ))}
      </div>
      <div class="presets">
        {DAY_PRESETS.map((p) => (
          <button
            key={p.name}
            type="button"
            class={`chip chip-small ${same(p.days) ? "is-on" : ""}`}
            aria-pressed={same(p.days)}
            onClick={() => props.onChange([...p.days])}
          >
            {p.name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
