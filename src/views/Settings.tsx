import { useState } from "preact/hooks";
import { go } from "../app/router";
import { SETTING_GROUPS, type SettingField } from "../domain/settings";
import type { HabitColor, HabitDefaults } from "../domain/types";
import { saveSettings, settings } from "../state/app";
import { resetSettings } from "../state/data";
import { Confirm } from "../ui/Confirm";
import { ColorField, EmojiField, WeekdayField } from "../ui/fields";
import { Icon } from "../ui/Icon";
import { Choices, DosesField, GoalField, Stepper, TimeField } from "../ui/planFields";
import { SubPage } from "../ui/SubPage";

/** Every change is saved at once. The screen draws what `domain/settings.ts` lists. */
export default function Settings() {
  const [asking, setAsking] = useState(false);
  return (
    <SubPage title="Settings">
      {SETTING_GROUPS.map((g) => (
        <section key={g.id} class="card menu-card settings" aria-label={g.title}>
          <h2>{g.title}</h2>
          {g.fields.map((f) => (
            <Field key={f.key} field={f} />
          ))}
          {g.id === "calendar" && (
            <button type="button" class="action" onClick={() => go("#/parts")}>
              <Icon name="clock" size={20} />
              <span>Parts of the day</span>
              <Icon name="right" size={18} />
            </button>
          )}
        </section>
      ))}
      <NewHabitCard />
      <section class="card menu-card" aria-label="Reset">
        {asking ? (
          <Confirm
            text="Set every setting back to its default? Your habits, parts of the day and templates stay."
            action="Reset settings"
            onCancel={() => setAsking(false)}
            onConfirm={() => {
              setAsking(false);
              void resetSettings();
            }}
          />
        ) : (
          <button type="button" class="btn" onClick={() => setAsking(true)}>
            Reset settings…
          </button>
        )}
      </section>
    </SubPage>
  );
}

function Field({ field: f }: { field: SettingField }) {
  const value = settings.value[f.key];
  const set = (next: unknown) => void saveSettings({ [f.key]: next });
  const hint = f.hint && <small class="hint">{f.hint}</small>;
  if (f.kind === "toggle")
    return (
      <label class="switch-line">
        <span>
          {f.label}
          {hint}
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-checked={value as boolean}
          checked={value as boolean}
          onChange={() => set(!value)}
        />
      </label>
    );
  if (f.kind === "color")
    return <ColorField legend={f.label} value={value as HabitColor} onChange={set} />;
  const options = f.options as readonly (readonly [string | number, string])[];
  if (options.length > 4)
    return (
      <label class="switch-line">
        <span>
          {f.label}
          {hint}
        </span>
        <select
          value={String(value)}
          onChange={(e) => set(options[e.currentTarget.selectedIndex]?.[0])}
        >
          {options.map(([v, text]) => (
            <option key={v} value={String(v)}>
              {text}
            </option>
          ))}
        </select>
      </label>
    );
  return (
    <Choices legend={f.label} value={value as string | number} options={options} onChange={set}>
      {hint}
    </Choices>
  );
}

/** What the form for a new habit starts with. */
function NewHabitCard() {
  const { newHabit, dayParts } = settings.value;
  const { plan } = newHabit;
  const change = (patch: Partial<HabitDefaults>) =>
    void saveSettings({ newHabit: { ...newHabit, ...patch } });
  const setPlan = (patch: Partial<HabitDefaults["plan"]>) =>
    change({ plan: { ...plan, ...patch } });
  return (
    <section class="card menu-card settings" aria-label="New habits">
      <h2>New habits start with</h2>
      <p class="muted small">A section with its own days or time goes first.</p>
      <EmojiField value={newHabit.emoji} onChange={(emoji) => change({ emoji })} />
      <ColorField
        value={newHabit.color}
        onChange={(color) => change({ color: color as HabitColor })}
      />
      <WeekdayField legend="Repeat on" value={plan.days} onChange={(days) => setPlan({ days })} />
      {!plan.doseTimes && (
        <TimeField
          legend="Time"
          value={plan.time}
          parts={dayParts}
          onChange={(time) => setPlan({ time })}
        />
      )}
      <DosesField doses={plan.doses} doseTimes={plan.doseTimes} onChange={setPlan} />
      <GoalField value={plan.goal} days={plan.days.length} onChange={(goal) => setPlan({ goal })} />
      <fieldset class="field">
        <legend>Weight in the score</legend>
        <Stepper
          label="Points"
          value={plan.points}
          max={10}
          onChange={(points) => setPlan({ points })}
        />
      </fieldset>
    </section>
  );
}
