import type { SettingField } from "../../domain/settings";
import type { HabitColor, Settings } from "../../domain/types";
import { saveSettings, settings } from "../../state/app";
import { ColorField } from "./fields";
import { Choices } from "./planFields";

/** Settings, drawn from what `domain/settings.ts` says about them. Every change is saved at once. */
export const Fields = (props: {
  fields: SettingField[];
  onChange?: (key: keyof Settings, value: unknown) => void;
}) => (
  <>
    {props.fields
      .filter((f) => !f.needs || settings.value[f.needs])
      .map((f) => (
        <Field
          key={f.key}
          field={f}
          of={props.fields.find((o) => o.key === f.needs)?.label}
          onChange={props.onChange}
        />
      ))}
  </>
);

function Field(props: {
  field: SettingField;
  of?: string;
  onChange?: (key: keyof Settings, value: unknown) => void;
}) {
  const f = props.field;
  const value = settings.value[f.key];
  const set = (next: unknown) => {
    void saveSettings({ [f.key]: next });
    props.onChange?.(f.key, next);
  };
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
  if (f.kind === "time")
    return (
      <div class="switch-line">
        <span>
          {f.label}
          {hint}
        </span>
        <input
          type="time"
          aria-label={props.of ? `${props.of}: ${f.label}` : f.label}
          required
          value={value as string}
          // Empty while it is being typed.
          onInput={(e) => e.currentTarget.value && set(e.currentTarget.value)}
        />
      </div>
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
