import "../../styles/colors.css";
import { useState } from "preact/hooks";
import { cssColors } from "../../app/theme";
import { palette, readableBackground, THEME_COLORS, type ThemeName } from "../../domain/colors";
import { isFaint } from "../../domain/palettes";
import type { ColorField, SettingField } from "../../domain/settings";
import { saveSettings, settings } from "../../state/app";
import { Fill } from "../../ui/Fill";
import { Icon } from "../../ui/Icon";
import { Tick } from "../../ui/Tick";

const THEMES: [ThemeName, string][] = [
  ["light", "In light"],
  ["dark", "In dark"],
];

/** The colour that fills the day and the background, for light and for dark apart. */
export const Colors = ({ fields }: { fields: SettingField[] }) => (
  <div class="columns">
    {THEMES.map(([theme, title]) => (
      <ThemeColors
        key={theme}
        theme={theme}
        title={title}
        fields={fields.filter((f): f is ColorField => f.kind === "color" && f.theme === theme)}
      />
    ))}
  </div>
);

function ThemeColors(props: { theme: ThemeName; title: string; fields: ColorField[] }) {
  const { theme, title, fields } = props;
  const [accentField, backgroundField] = fields;
  // Shown at once while a colour is being picked; saved when the picking is over.
  const [draft, setDraft] = useState<Record<string, string>>({});
  if (!accentField || !backgroundField) return null;
  const of = (f: ColorField) => draft[f.key] ?? settings.value[f.key];
  const [accent, background] = [of(accentField), of(backgroundField)];
  const own = THEME_COLORS[theme];
  const save = (patch: Record<string, string | undefined>) => {
    setDraft({});
    void saveSettings(patch);
  };
  const isOwn = accent !== own.accent || background !== own.background;
  return (
    <section class="theme-colors" aria-label={title}>
      <h3>{title}</h3>
      <Preview theme={theme} accent={accent} background={background} />
      {fields.map((f) => {
        const value = of(f);
        return (
          <fieldset key={f.key} class="field">
            <legend>{f.label}</legend>
            <div class="swatches">
              {f.presets.map(([hex, name]) => (
                <button
                  key={hex}
                  type="button"
                  class={`swatch ${hex === value ? "is-on" : ""}`}
                  style={{ "--c": hex }}
                  aria-label={name}
                  title={name}
                  aria-pressed={hex === value}
                  onClick={() => save({ [f.key]: hex })}
                />
              ))}
              <label
                class={`swatch is-own ${f.presets.some(([hex]) => hex === value) ? "" : "is-on"}`}
                style={{ "--c": value }}
                title="Any other colour"
              >
                <input
                  type="color"
                  value={value}
                  aria-label={`Any other ${f.label.toLowerCase()}`}
                  onInput={(e) => setDraft({ ...draft, [f.key]: e.currentTarget.value })}
                  onChange={(e) => save({ [f.key]: e.currentTarget.value })}
                />
                <Icon name="edit" size={16} />
              </label>
            </div>
          </fieldset>
        );
      })}
      {readableBackground(theme, background) !== background && (
        <p class="hint">
          The background is made a little {theme === "light" ? "lighter" : "darker"}, so that every
          word stays easy to read.
        </p>
      )}
      {isFaint(theme, accent, background) && (
        <p class="hint">
          This colour is close to the background: what is done will be hard to see.
        </p>
      )}
      {isOwn && (
        <button
          type="button"
          class="btn btn-small"
          onClick={() => save({ [accentField.key]: undefined, [backgroundField.key]: undefined })}
        >
          Back to {theme === "light" ? "yellow on white" : "yellow on black"}
        </button>
      )}
    </section>
  );
}

/** A small Today in the colours of a theme, also while the other one is on. */
const Preview = (props: { theme: ThemeName; accent: string; background: string }) => (
  <div
    class="preview"
    data-theme={props.theme}
    style={cssColors(palette(props.theme, props.accent, props.background))}
    aria-hidden="true"
    inert
  >
    <Fill percent={58}>
      <p>
        58<small>%</small>
      </p>
    </Fill>
    <ul>
      <li class="is-done">
        <span>☕ Coffee</span>
        <Tick done count={1} doses={1} />
      </li>
      <li>
        <span>🚶 Walk</span>
        <Tick done={false} count={0} doses={1} />
      </li>
    </ul>
    <span class="btn btn-primary btn-small">Done</span>
  </div>
);
