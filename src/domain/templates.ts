/**
 * Starter templates (PRODUCT §4). The app has no default habits: a template is only
 * applied when the user picks it, and only the habits they keep.
 */

import type { PlanPatch } from "./plan";
import type { HHMM, Template, TemplateHabit } from "./types";

const h = (name: string, emoji: string, color: string, plan?: PlanPatch): TemplateHabit => ({
  name,
  emoji,
  color,
  ...(plan ? { plan } : {}),
});

const at = (time: HHMM): PlanPatch => ({ time: { kind: "at", time } });
const between = (start: HHMM, end: HHMM): PlanPatch => ({ time: { kind: "window", start, end } });
const part = (partId: string) => ({ time: { kind: "part", partId } }) as const;

const WEEKDAYS: PlanPatch = { days: [0, 1, 2, 3, 4] };
const MON_WED_FRI: PlanPatch = { days: [0, 2, 4] };
const TUE_THU: PlanPatch = { days: [1, 3] };

export const TEMPLATES: Template[] = [
  {
    id: "full-day",
    name: "Full day routine",
    emoji: "🗓️",
    color: "indigo",
    description: "Morning to night: health, office, learning and sleep.",
    sections: [
      {
        name: "Morning",
        emoji: "☀️",
        habits: [
          h("Wake", "⏰", "red", at("06:00")),
          h("Black coffee", "☕", "amber"),
          h("Fruits", "🍎", "blue"),
          h("Gym + cardio", "🏋️", "purple", between("06:30", "07:30")),
          h("Cow milk", "🥛", "pink"),
          h("Protein + creatine", "🥤", "teal"),
          h("Face serum", "🧴", "orange"),
        ],
      },
      {
        name: "Day",
        emoji: "🏢",
        habits: [
          h("Office", "🏢", "green", { ...WEEKDAYS, ...between("10:00", "19:00") }),
          h("Stairs steps", "🪜", "blue", WEEKDAYS),
          h("Boiled eggs", "🥚", "amber"),
          h("Vitamins", "💊", "pink"),
          h("News & article", "📰", "teal"),
          h("Oats + almond & chia seeds", "🥣", "orange"),
          h("Seeds", "🌰", "cyan"),
          h("Walking", "🚶", "green"),
          h("Water 4L", "💧", "blue"),
        ],
      },
      {
        name: "Learning",
        emoji: "🧠",
        habits: [
          h("DSA Leetcode", "💻", "indigo"),
          h("Book reading", "📖", "purple"),
          h("Dev, certification", "🎓", "teal"),
        ],
      },
      {
        name: "Night",
        emoji: "🌙",
        habits: [h("Sleep", "😴", "indigo", at("23:00"))],
      },
    ],
  },
  {
    id: "daily-essentials",
    name: "Daily essentials",
    emoji: "📄",
    color: "green",
    description: "A short list of basics for every day.",
    sections: [
      {
        name: "General",
        emoji: "",
        habits: [
          h("Drink water", "💧", "blue"),
          h("Walk", "🚶", "green"),
          h("Eat fruit", "🍎", "red"),
          h("Read", "📖", "purple"),
          h("No phone in bed", "📵", "orange"),
          h("Sleep on time", "😴", "indigo", at("23:00")),
        ],
      },
    ],
  },
  {
    id: "morning",
    name: "Morning routine",
    emoji: "☀️",
    color: "amber",
    description: "Start the day the same way every day.",
    sections: [
      {
        name: "Wake up",
        emoji: "⏰",
        habits: [
          h("Wake on time", "⏰", "red", at("06:00")),
          h("Glass of water", "💧", "blue"),
          h("Make the bed", "🛏️", "teal"),
        ],
      },
      {
        name: "Before office",
        emoji: "🏢",
        habits: [
          h("Exercise", "🤸", "orange"),
          h("Shower", "🚿", "cyan"),
          h("Plan the day", "📝", "indigo", WEEKDAYS),
        ],
      },
    ],
  },
  {
    id: "gym",
    name: "Gym",
    emoji: "🏋️",
    color: "purple",
    description: "Before, during and after a workout.",
    sections: [
      { name: "Before", emoji: "🔥", habits: [h("Warm-up", "🤸", "orange")] },
      {
        name: "Workout",
        emoji: "🏋️",
        habits: [h("Strength", "🏋️", "purple", MON_WED_FRI), h("Cardio", "🏃", "red", TUE_THU)],
      },
      {
        name: "After",
        emoji: "🧘",
        habits: [h("Stretching", "🧘", "teal"), h("Protein", "🥤", "green")],
      },
    ],
  },
  {
    id: "medicine",
    name: "Medicine",
    emoji: "💊",
    color: "pink",
    description: "Empty sections to add your own medicines.",
    sections: [
      { name: "Morning", emoji: "☀️", defaults: part("morning"), habits: [] },
      { name: "Afternoon", emoji: "🌤️", defaults: part("afternoon"), habits: [] },
      { name: "Night", emoji: "🌙", defaults: part("night"), habits: [] },
    ],
  },
  {
    id: "study",
    name: "Study & DSA",
    emoji: "📚",
    color: "blue",
    description: "Problems, reading, courses and projects.",
    sections: [
      {
        name: "General",
        emoji: "",
        habits: [
          h("Solve a DSA problem", "💻", "indigo", WEEKDAYS),
          h("Read 20 pages", "📖", "purple"),
          h("Course or certification", "🎓", "teal"),
          h("Revise notes", "📝", "amber", { days: [6] }),
          h("Build the side project", "🛠️", "orange", { days: [5, 6] }),
        ],
      },
    ],
  },
  {
    id: "office",
    name: "Office day",
    emoji: "🏢",
    color: "teal",
    description: "Before, during and after work, Monday to Friday.",
    sections: [
      {
        name: "Before office",
        emoji: "🌅",
        defaults: { ...WEEKDAYS, time: { kind: "window", start: "08:00", end: "09:30" } },
        habits: [
          h("Plan the day", "🗒️", "indigo", { ...WEEKDAYS, ...at("09:00") }),
          h("Pack lunch and water", "🍱", "amber", { ...WEEKDAYS, ...at("08:30") }),
        ],
      },
      {
        name: "At office",
        emoji: "🏢",
        defaults: WEEKDAYS,
        habits: [
          h("Deep work, 2 hours", "🎯", "purple", { ...WEEKDAYS, ...between("10:00", "12:00") }),
          h("Stand up and stretch", "🧍", "green", { ...WEEKDAYS, doses: 3 }),
          h("Walk after lunch", "🚶", "teal", { ...WEEKDAYS, ...between("13:00", "14:30") }),
        ],
      },
      {
        name: "After office",
        emoji: "🌇",
        defaults: { ...WEEKDAYS, ...part("evening") },
        habits: [
          h("Inbox to zero", "📥", "blue", { ...WEEKDAYS, ...at("18:00") }),
          h("No work after dinner", "🌙", "pink", { ...WEEKDAYS, ...part("night") }),
        ],
      },
    ],
  },
  {
    id: "sleep",
    name: "Better sleep",
    emoji: "😴",
    color: "indigo",
    description: "A calm evening and a steady bedtime.",
    sections: [
      {
        name: "Before sleep",
        emoji: "🌙",
        defaults: { ...part("night") },
        habits: [
          h("No coffee after 4 pm", "☕", "amber", at("16:00")),
          h("Screens off", "📵", "red", at("22:00")),
          h("Read a few pages", "📖", "purple", between("22:00", "22:30")),
          h("In bed", "🛏️", "indigo", at("22:45")),
        ],
      },
    ],
  },
  {
    id: "home",
    name: "Home and chores",
    emoji: "🧹",
    color: "orange",
    description: "Small daily things, and the weekly ones.",
    sections: [
      {
        name: "Every day",
        emoji: "🏠",
        habits: [
          h("Make the bed", "🛏️", "blue", { ...part("morning") }),
          h("Dishes", "🍽️", "teal", { ...part("evening") }),
          h("Ten-minute tidy", "🧺", "amber", { ...part("evening") }),
        ],
      },
      {
        name: "Every week",
        emoji: "📅",
        habits: [
          h("Laundry", "👕", "purple", { days: [5] }),
          h("Clean the floor", "🧹", "green", { goal: { period: "week", target: 2 } }),
          h("Water the plants", "🪴", "green", { days: [2, 6] }),
          h("Groceries", "🛒", "orange", { days: [6] }),
        ],
      },
    ],
  },
  {
    id: "mind",
    name: "Calm mind",
    emoji: "🧘",
    color: "purple",
    description: "Meditation, gratitude, time outside and time with people.",
    sections: [
      {
        name: "General",
        emoji: "",
        habits: [
          h("Meditate 10 minutes", "🧘", "purple", { ...part("morning") }),
          h("Three good things", "🙏", "amber", { ...part("night") }),
          h("Time outside", "🌳", "green"),
          h("Journal", "✍️", "indigo", { goal: { period: "week", target: 3 } }),
          h("Call family or a friend", "📞", "pink", { goal: { period: "week", target: 2 } }),
        ],
      },
    ],
  },
  {
    id: "money",
    name: "Money",
    emoji: "💰",
    color: "green",
    description: "Know where it goes: a minute a day, a check a month.",
    sections: [
      {
        name: "General",
        emoji: "",
        habits: [
          h("Write down spending", "🧾", "amber", { ...part("night") }),
          h("No impulse buys", "🛑", "red"),
          h("Weekly budget check", "📊", "blue", { days: [6] }),
          h("Move money to savings", "🏦", "green", { goal: { period: "month", target: 1 } }),
        ],
      },
    ],
  },
];

export const habitCount = (t: Template) => t.sections.reduce((n, s) => n + s.habits.length, 0);
