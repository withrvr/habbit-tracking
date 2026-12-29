import type { Settings } from "./types";

/**
 * Every setting as data: the Settings screen draws itself from this list, and import checks a
 * file against it. Day parts, new-habit defaults and templates have screens of their own.
 */

type Plain = Exclude<keyof Settings, "dayParts" | "newHabit" | "templates" | "compares">;
/** A key whose values are of type T, with those values. */
type KeyOf<T> = { [K in Plain]: Settings[K] extends T ? K : never }[Plain];

interface Text {
  label: string;
  hint?: string;
}
type ChoiceField = {
  [K in KeyOf<string>]: Text & {
    kind: "choice";
    key: K;
    options: readonly (readonly [Settings[K], string])[];
  };
}[KeyOf<string>];
type ToggleField = Text & { kind: "toggle"; key: KeyOf<boolean> };
type NumberField = Text & {
  kind: "number";
  key: KeyOf<number>;
  options: readonly (readonly [number, string])[];
};
type ColorField = Text & { kind: "color"; key: "accent" };
export type SettingField =
  Exclude<ChoiceField, { key: "accent" }> | ToggleField | NumberField | ColorField;

export interface SettingGroup {
  id: string;
  title: string;
  fields: SettingField[];
}

export const SETTING_GROUPS: SettingGroup[] = [
  {
    id: "appearance",
    title: "Appearance",
    fields: [
      {
        kind: "choice",
        key: "theme",
        label: "Theme",
        options: [
          ["system", "System"],
          ["light", "Light"],
          ["dark", "Dark"],
        ],
      },
      {
        kind: "choice",
        key: "look",
        label: "Look",
        hint: "Simple is flat and quiet: white areas, thin lines, less around the list.",
        options: [
          ["soft", "Soft"],
          ["simple", "Simple"],
        ],
      },
      { kind: "color", key: "accent", label: "Accent colour" },
      {
        kind: "choice",
        key: "density",
        label: "Rows",
        options: [
          ["roomy", "Roomy"],
          ["compact", "Compact"],
        ],
      },
      {
        kind: "choice",
        key: "cells",
        label: "Tick boxes",
        options: [
          ["square", "Square"],
          ["round", "Round"],
        ],
      },
      { kind: "toggle", key: "showEmoji", label: "Show the emoji of habits" },
      { kind: "toggle", key: "weekendTint", label: "Shade weekends in the grid" },
    ],
  },
  {
    id: "calendar",
    title: "Calendar and time",
    fields: [
      {
        kind: "choice",
        key: "weekStart",
        label: "Week starts on",
        hint: "Weekly goals and streaks follow it too.",
        options: [
          ["mon", "Monday"],
          ["sun", "Sunday"],
          ["sat", "Saturday"],
        ],
      },
      {
        kind: "number",
        key: "dayStartHour",
        label: "The day ends at",
        hint: "For late evenings: until then, ticks still go to the day before.",
        options: [
          [0, "Midnight"],
          [1, "1:00"],
          [2, "2:00"],
          [3, "3:00"],
          [4, "4:00"],
          [5, "5:00"],
        ],
      },
      {
        kind: "choice",
        key: "clock",
        label: "Clock",
        options: [
          ["24", "18:30"],
          ["12", "6:30 pm"],
        ],
      },
      { kind: "toggle", key: "weekNumbers", label: "Week numbers in the calendar" },
      { kind: "toggle", key: "futureTicks", label: "Allow ticking future days" },
    ],
  },
  {
    id: "behaviour",
    title: "Behaviour",
    fields: [
      { kind: "toggle", key: "haptics", label: "Vibrate when a row lifts" },
      { kind: "toggle", key: "swipe", label: "Swipe to change the day" },
      {
        kind: "toggle",
        key: "planLine",
        label: "Show the plan in charts",
        hint: "A green line: what was planned.",
      },
      {
        kind: "toggle",
        key: "confirmDelete",
        label: "Ask before deleting",
        hint: "Undo is offered either way.",
      },
      {
        kind: "number",
        key: "holdMs",
        label: "Hold for the menu",
        options: [
          [300, "Short"],
          [450, "Normal"],
          [700, "Long"],
        ],
      },
      {
        kind: "number",
        key: "graceMinutes",
        label: "On time within",
        hint: "For habits at a time, before and after it.",
        options: [
          [5, "5 min"],
          [15, "15 min"],
          [30, "30 min"],
          [60, "1 hour"],
        ],
      },
      {
        kind: "number",
        key: "streakPercent",
        label: "A good day is at least",
        hint: "Good days in a row make the overall streak.",
        options: [
          [50, "50%"],
          [60, "60%"],
          [70, "70%"],
          [80, "80%"],
          [90, "90%"],
          [100, "100%"],
        ],
      },
    ],
  },
  {
    id: "backup",
    title: "Backup",
    fields: [
      {
        kind: "number",
        key: "backupReminderDays",
        label: "Remind me without a backup for",
        hint: "Only while automatic backup is off.",
        options: [
          [7, "7 days"],
          [14, "14 days"],
          [30, "30 days"],
          [0, "Never"],
        ],
      },
    ],
  },
];

export const SETTING_FIELDS = SETTING_GROUPS.flatMap((g) => g.fields);
