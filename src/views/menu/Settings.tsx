import type { VNode } from "preact";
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
import { Icon, type IconName } from "../../ui/Icon";
import { SubPage } from "../../ui/SubPage";
import { TwoColumns } from "../../ui/TwoColumns";
import { Colors } from "./Colors";

const group = (id: string) => SETTING_GROUPS.find((g) => g.id === id);

/** One group of `domain/settings.ts`, and the way to what belongs to it. */
function Group({ id, link }: { id: string; link?: [IconName, string, string] }) {
  const g = group(id);
  if (!g) return null;
  return (
    <section class="block settings" aria-label={g.title}>
      <h2>{g.title}</h2>
      <Fields fields={g.fields} />
      {link && (
        <button type="button" class="action" onClick={() => go(link[2])}>
          <Icon name={link[0]} size={20} />
          <span>{link[1]}</span>
          <Icon name="right" size={18} />
        </button>
      )}
    </section>
  );
}

/** How long each is, so that two columns come out even. */
const PARTS: { size: number; view: () => VNode }[] = [
  { size: 4, view: () => <Group key="appearance" id="appearance" /> },
  {
    size: 4,
    view: () => (
      <Group key="calendar" id="calendar" link={["clock", "Parts of the day", "#/parts"]} />
    ),
  },
  {
    size: 5,
    view: () => (
      <Group key="behaviour" id="behaviour" link={["bell", "Notifications", "#/notifications"]} />
    ),
  },
  { size: 6, view: () => <NewHabitCard key="new" /> },
];

/** Every change is saved at once. The screen draws what `domain/settings.ts` lists. */
export default function Settings() {
  const colors = group("colors");
  const [asking, setAsking] = useState(false);
  return (
    <SubPage title="Settings">
      <section class="block" aria-label={colors?.title}>
        <h2>{colors?.title}</h2>
        <Colors fields={colors?.fields ?? []} />
      </section>
      <TwoColumns items={PARTS} size={(p) => p.size}>
        {(p) => p.view()}
      </TwoColumns>
      <section class="block" aria-label="Reset">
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
    <section class="block settings" aria-label="New habits">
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
