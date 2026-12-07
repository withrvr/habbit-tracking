/**
 * Starter templates (PRODUCT §4). The app has no default habits: a template is only
 * applied when the user picks it, and only the habits they keep.
 */

export interface TemplateHabit {
  name: string;
  emoji: string;
  color: string;
}

export interface TemplateSection {
  name: string;
  emoji: string;
  habits: TemplateHabit[];
}

export interface Template {
  id: string;
  name: string;
  emoji: string;
  color: string;
  description: string;
  sections: TemplateSection[];
}

const h = (name: string, emoji: string, color: string): TemplateHabit => ({ name, emoji, color });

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
          h("Wake (6 am)", "⏰", "red"),
          h("Black coffee", "☕", "amber"),
          h("Fruits", "🍎", "blue"),
          h("Gym + cardio", "🏋️", "purple"),
          h("Cow milk", "🥛", "pink"),
          h("Protein + creatine", "🥤", "teal"),
          h("Face serum", "🧴", "orange"),
        ],
      },
      {
        name: "Day",
        emoji: "🏢",
        habits: [
          h("Office", "🏢", "green"),
          h("Stairs steps", "🪜", "blue"),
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
        habits: [h("Sleep (11 pm)", "😴", "indigo")],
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
          h("Sleep on time", "😴", "indigo"),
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
        habits: [h("Strength", "🏋️", "purple"), h("Cardio", "🏃", "red")],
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
      { name: "Morning", emoji: "☀️", habits: [] },
      { name: "Afternoon", emoji: "🌤️", habits: [] },
      { name: "Night", emoji: "🌙", habits: [] },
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
          h("Solve a DSA problem", "💻", "indigo"),
          h("Read 20 pages", "📖", "purple"),
          h("Course or certification", "🎓", "teal"),
          h("Revise notes", "📝", "amber"),
          h("Build the side project", "🛠️", "orange"),
        ],
      },
    ],
  },
];

export const habitCount = (t: Template) => t.sections.reduce((n, s) => n + s.habits.length, 0);
