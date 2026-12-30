import { useState } from "preact/hooks";
import { go } from "../../app/router";
import { NO_REMINDER } from "../../domain/factory";
import { SETTING_GROUPS } from "../../domain/settings";
import type { HabitColor, HabitDefaults } from "../../domain/types";
import { saveSettings, settings } from "../../state/app";
import { resetSettings } from "../../state/data";
import { Confirm } from "../../ui/Confirm";
import { ColorField, EmojiField, WeekdayField } from "../../ui/forms/fields";
import { DosesField, GoalField, Stepper, TimeField } from "../../ui/forms/planFields";
import { ReminderField } from "../../ui/forms/ReminderField";
import { Fields } from "../../ui/forms/SettingFields";
import { Icon } from "../../ui/Icon";
import { SubPage } from "../../ui/SubPage";

/** Every change is saved at once. The screen draws what `domain/settings.ts` lists. */
export default function Settings() {
  const [asking, setAsking] = useState(false);
  return (
    <SubPage title="Settings">
      {SETTING_GROUPS.filter((g) => g.id !== "notifications").map((g) => (
        <section key={g.id} class="card menu-card settings" aria-label={g.title}>
          <h2>{g.title}</h2>
          <Fields fields={g.fields} />
          {g.id === "calendar" && (
            <button type="button" class="action" onClick={() => go("#/parts")}>
              <Icon name="clock" size={20} />
              <span>Parts of the day</span>
              <Icon name="right" size={18} />
            </button>
          )}
          {g.id === "behaviour" && (
            <button type="button" class="action" onClick={() => go("#/notifications")}>
              <Icon name="bell" size={20} />
              <span>Notifications</span>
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
      <ReminderField
        value={newHabit.reminder ?? NO_REMINDER}
        plan={plan}
        onChange={(reminder) => change({ reminder })}
      />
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
