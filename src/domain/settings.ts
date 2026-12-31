import type { Hex, ThemeName } from "./colors";
import { ACCENTS, BACKGROUNDS } from "./palettes";
import type { Settings } from "./types";

/**
 * Every setting as data: the Settings screen draws itself from this list, and import checks a
 * file against it. Day parts, new-habit defaults and templates have screens of their own.
 */

type Plain = Exclude<keyof Settings, "dayParts" | "newHabit" | "templates" | "compares">;
/** A key whose values are of type T, with those values. */
type KeyOf<T> = { [K in Plain]: Settings[K] extends T ? K : never }[Plain];

type TimeKey = "morningAt" | "eveningAt" | "quietFrom" | "quietTo";
type ColorKey = "lightAccent" | "lightBackground" | "darkAccent" | "darkBackground";

interface Text {
  label: string;
  hint?: string;
  /** Shown only while this one is on. */
  needs?: KeyOf<boolean>;
}
type ChoiceField = {
  [K in Exclude<KeyOf<string>, TimeKey | ColorKey>]: Text & {
    kind: "choice";
    key: K;
    options: readonly (readonly [Settings[K], string])[];
  };
}[Exclude<KeyOf<string>, TimeKey | ColorKey>];
type ToggleField = Text & { kind: "toggle"; key: KeyOf<boolean> };
type NumberField = Text & {
  kind: "number";
  key: KeyOf<number>;
  options: readonly (readonly [number, string])[];
};
type TimeField = Text & { kind: "time"; key: TimeKey };
export type ColorField = Text & {
  kind: "color";
  key: ColorKey;
  /** The theme it is for: each has its own colours. */
  theme: ThemeName;
  presets: readonly (readonly [Hex, string])[];
};
export type SettingField = ChoiceField | ToggleField | NumberField | TimeField | ColorField;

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
        hint: "System follows this device.",
        options: [
          ["light", "Light"],
          ["dark", "Dark"],
          ["system", "System"],
        ],
      },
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
      {
        kind: "toggle",
        key: "habitColors",
        label: "A colour for each habit",
        hint: "Its ticks take it. Off: one colour for everything.",
      },
      { kind: "toggle", key: "showEmoji", label: "Show the emoji of habits" },
      { kind: "toggle", key: "weekendTint", label: "Shade weekends in the grid" },
      {
        kind: "toggle",
        key: "water",
        label: "Moving water",
        hint: "What fills up has waves on top. Off: a straight line.",
      },
    ],
  },
  {
    id: "colors",
    title: "Colours",
    fields: [
      {
        kind: "color",
        key: "lightAccent",
        theme: "light",
        label: "Colour",
        presets: ACCENTS,
      },
      {
        kind: "color",
        key: "lightBackground",
        theme: "light",
        label: "Background",
        presets: BACKGROUNDS.light,
      },
      { kind: "color", key: "darkAccent", theme: "dark", label: "Colour", presets: ACCENTS },
      {
        kind: "color",
        key: "darkBackground",
        theme: "dark",
        label: "Background",
        presets: BACKGROUNDS.dark,
      },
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
      { kind: "toggle", key: "celebrate", label: "Celebrate streaks of 7, 30, 100 … days" },
      { kind: "toggle", key: "swipe", label: "Swipe to change the day" },
      {
        kind: "toggle",
        key: "shortcuts",
        label: "Keyboard shortcuts",
        hint: "Press ? to see them.",
      },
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
    id: "notifications",
    title: "Notifications",
    fields: [
      {
        kind: "toggle",
        key: "morningBrief",
        label: "Morning brief",
        hint: "Today's plan, and how yesterday went.",
      },
      { kind: "time", key: "morningAt", label: "At", needs: "morningBrief" },
      {
        kind: "toggle",
        key: "eveningReport",
        label: "End-of-day report",
        hint: "What is done, what is still open, and streaks at risk.",
      },
      { kind: "time", key: "eveningAt", label: "At", needs: "eveningReport" },
      {
        kind: "toggle",
        key: "habitReminders",
        label: "Habit reminders",
        hint: "For the habits you choose below, at their time.",
      },
      {
        kind: "number",
        key: "snoozeMinutes",
        label: "Snooze for",
        needs: "habitReminders",
        options: [
          [5, "5 min"],
          [10, "10 min"],
          [15, "15 min"],
          [30, "30 min"],
          [60, "1 hour"],
        ],
      },
      {
        kind: "number",
        key: "nagMinutes",
        label: "“Ends soon” comes before the end by",
        hint: "For ranges and parts of the day, where a habit has it switched on.",
        needs: "habitReminders",
        options: [
          [10, "10 min"],
          [15, "15 min"],
          [30, "30 min"],
          [60, "1 hour"],
        ],
      },
      {
        kind: "toggle",
        key: "quietHours",
        label: "Quiet hours",
        hint: "Nothing is shown then, except what you snoozed.",
      },
      { kind: "time", key: "quietFrom", label: "From", needs: "quietHours" },
      { kind: "time", key: "quietTo", label: "To", needs: "quietHours" },
      {
        kind: "toggle",
        key: "badge",
        label: "Number on the app icon",
        hint: "How many habits are left today. Only for the installed app.",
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
