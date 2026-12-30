import { reminderFor } from "../../domain/factory";
import { endOf, hasStart, REMIND_AT } from "../../domain/schedule";
import type { PlanVersion, Reminder } from "../../domain/types";
import { settings } from "../../state/app";
import { askPermission, permission } from "../../state/notices";
import { Choices, TimeInput } from "./planFields";

const WHEN = [
  ["start", "At its time"],
  ["custom", "Another time"],
] as const;

/** Whether, and when, a habit reminds. Switching it on asks the browser for permission. */
export function ReminderField(props: {
  value: Reminder;
  plan: Omit<PlanVersion, "from">;
  onChange: (reminder: Reminder) => void;
}) {
  const { value, onChange } = props;
  const plan = { ...props.plan, from: "" };
  const own = hasStart(plan, settings.value);
  const set = (patch: Partial<Reminder>) => {
    const next = { ...value, ...patch };
    onChange(reminderFor(next, next.enabled, own));
  };
  return (
    <fieldset class="field">
      <legend>Reminder</legend>
      <label class="switch-line">
        <span>
          Remind me
          <small class="hint">A notification of this browser, while the app is open.</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-checked={value.enabled}
          checked={value.enabled}
          onChange={() => {
            set({ enabled: !value.enabled });
            if (!value.enabled) void askPermission();
          }}
        />
      </label>
      {value.enabled && (
        <>
          {own && (
            <Choices legend="When" value={value.at} options={WHEN} onChange={(at) => set({ at })} />
          )}
          {(!own || value.at === "custom") && (
            <div class="times">
              <TimeInput
                label="Remind at"
                value={value.customTime ?? REMIND_AT}
                onChange={(time) => set({ at: "custom", customTime: time })}
              />
            </div>
          )}
          {endOf(plan, settings.value) !== null && (
            <label class="check-line">
              <input
                type="checkbox"
                checked={value.nagAtEnd}
                onChange={() => set({ nagAtEnd: !value.nagAtEnd })}
              />
              <span>Again {settings.value.nagMinutes} minutes before it ends, if not done</span>
            </label>
          )}
          {permission.value === "denied" && (
            <small class="hint">
              This browser blocks notifications of the app. Menu → Notifications says how to allow
              them.
            </small>
          )}
        </>
      )}
    </fieldset>
  );
}
