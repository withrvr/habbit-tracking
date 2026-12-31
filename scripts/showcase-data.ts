/**
 * Two years of somebody's life with the app: what the film shows, and a file anyone can open to look
 * around (examples/two-years.json). Invented, and the same every time for the same day.
 *
 * `npm run showcase -- [YYYY-MM-DD]` writes the file so that it ends on that day.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { type AppData, buildFile } from "../src/domain/backup.ts";
import { periodOf } from "../src/domain/dates.ts";
import type {
  Entry,
  Goal,
  Habit,
  HabitColor,
  HabitTime,
  PlanVersion,
  Weekday,
} from "../src/domain/types.ts";
import { random, shift, weekday } from "./demo-data.ts";

const FILE = "examples/two-years.json";
const DAYS = 729;
const WORKDAYS: Weekday[] = [0, 1, 2, 3, 4];
const EVERY_DAY: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

interface Plan {
  days?: Weekday[];
  time?: HabitTime;
  doses?: number;
  doseTimes?: string[];
  goal?: Goal;
}
interface Person extends Plan {
  id: string;
  name: string;
  emoji: string;
  color: HabitColor;
  /** How often it is done at the beginning and at the end of the two years, 0 to 1. */
  from: number;
  to: number;
  /** Days before the end on which it was begun, if not on the first day. */
  begun?: number;
  /** Never missed since so many days. */
  streak?: number;
  /** Another plan from so many days before the end on. */
  later?: Plan & { ago: number };
  /** Given up so many days before the end. */
  archived?: number;
  /** Done today already, at this time. */
  today?: string;
}

const at = (time: string): HabitTime => ({ kind: "at", time });
const between = (start: string, end: string): HabitTime => ({ kind: "window", start, end });

/** [page, emoji, colour, [section, emoji, habits]] */
const PAGES: [string, string, string, [string, string, Person[]][]][] = [
  [
    "Daily",
    "🌤️",
    "amber",
    [
      [
        "Morning",
        "☀️",
        [
          {
            id: "wake",
            name: "Wake up early",
            emoji: "⏰",
            color: "red",
            time: at("06:30"),
            from: 0.5,
            to: 0.9,
            today: "06:34",
          },
          {
            id: "water",
            name: "Drink water",
            emoji: "💧",
            color: "blue",
            doses: 3,
            from: 0.6,
            to: 0.93,
          },
          {
            id: "meditate",
            name: "Meditate",
            emoji: "🧘",
            color: "teal",
            from: 0.35,
            to: 0.88,
            begun: 610,
            streak: 45,
          },
        ],
      ],
      [
        "Work",
        "💼",
        [
          {
            id: "plan",
            name: "Plan the day",
            emoji: "📝",
            color: "indigo",
            days: WORKDAYS,
            time: at("09:00"),
            from: 0.6,
            to: 0.95,
            today: "09:02",
          },
          {
            id: "focus",
            name: "Deep work",
            emoji: "🎯",
            color: "purple",
            days: WORKDAYS,
            time: between("10:00", "12:00"),
            from: 0.45,
            to: 0.85,
            begun: 520,
          },
        ],
      ],
      [
        "Evening",
        "🌙",
        [
          {
            id: "read",
            name: "Read 20 pages",
            emoji: "📖",
            color: "orange",
            time: between("21:00", "22:30"),
            from: 0.55,
            to: 0.94,
            streak: 120,
          },
          {
            id: "phone",
            name: "Phone away",
            emoji: "📵",
            color: "cyan",
            time: at("22:30"),
            from: 0.3,
            to: 0.78,
            begun: 400,
          },
          {
            id: "shower",
            name: "Cold shower",
            emoji: "🚿",
            color: "blue",
            from: 0.7,
            to: 0.2,
            archived: 560,
          },
        ],
      ],
    ],
  ],
  [
    "Fitness",
    "💪",
    "red",
    [
      [
        "Training",
        "",
        [
          {
            id: "strength",
            name: "Strength",
            emoji: "🏋️",
            color: "red",
            days: [0, 3],
            time: between("18:00", "19:30"),
            from: 0.6,
            to: 0.92,
            // Two days a week in the first year, three in the second.
            later: { ago: 364, days: [0, 2, 4] },
          },
          {
            id: "run",
            name: "Run",
            emoji: "🏃",
            color: "green",
            goal: { period: "week", target: 3 },
            from: 0.25,
            to: 0.5,
          },
          {
            id: "yoga",
            name: "योग (yoga)",
            emoji: "🤸",
            color: "pink",
            days: [1, 3, 5],
            from: 0.5,
            to: 0.86,
            begun: 300,
          },
        ],
      ],
    ],
  ],
  [
    "Health",
    "❤️",
    "pink",
    [
      [
        "Every day",
        "",
        [
          {
            id: "medicine",
            name: "Medicine",
            emoji: "💊",
            color: "pink",
            doses: 2,
            doseTimes: ["08:00", "20:00"],
            from: 0.85,
            to: 0.98,
            streak: 210,
          },
          {
            id: "fruit",
            name: "Eat fruit",
            emoji: "🍎",
            color: "green",
            from: 0.5,
            to: 0.84,
          },
        ],
      ],
    ],
  ],
  [
    "Learning",
    "📚",
    "purple",
    [
      [
        "A little every day",
        "",
        [
          {
            id: "language",
            name: "Spanish",
            emoji: "🗣️",
            color: "amber",
            from: 0.4,
            to: 0.9,
            begun: 480,
            streak: 64,
          },
          {
            id: "guitar",
            name: "Guitar",
            emoji: "🎸",
            color: "orange",
            goal: { period: "week", target: 4 },
            from: 0.3,
            to: 0.62,
            begun: 365,
          },
        ],
      ],
    ],
  ],
];

/** Days before the end: ill, and nothing got done; away, and all of it was skipped on purpose. */
const ILL = [318, 324] as const;
const AWAY = [128, 135] as const;
const within = (ago: number, [from, to]: readonly [number, number]) => ago >= from && ago <= to;

/** The newest first, and none of them twice. */
const DAY_NOTES = [
  "Slept badly, still showed up.",
  "First song on the guitar without stopping!",
  "Phone in the other room: read twice as long.",
  "Quiet Sunday. Planned the week in ten minutes.",
  "Cold morning, warm run. Worth it.",
  "Too much coffee after four. Not again.",
  "Finished the book. The next one is already on the table.",
  "Back from the holiday. Started with water and a walk.",
  "Tickets booked. Ten days until the sea.",
  "Woke up before the alarm.",
  "Rain all day, so stretching in place of a run.",
  "Friends over. Skipped the evening list, no regrets.",
  "Meditated on the train. It counts.",
  "Best run in weeks. No music this time.",
  "Three chords on the guitar. Fingers hurt.",
  "Long day at work. Did the small things only.",
  "Ordered food in Spanish, and it arrived!",
  "Fever is gone. Slowly again.",
  "Sore throat. Early night.",
  "Skipped the gym, walked home instead.",
  "New Year, same list. That is the idea.",
  "Snow! Ran anyway, slowly.",
  "Mum's birthday. Good cake, no running.",
  "New running shoes. They are very orange.",
  "First ten kilometres without a break.",
  "Tired, but the day still ended at 80%.",
  "A second-hand guitar, and no idea how to hold it.",
  "Two hours of deep work before the first message.",
  "Read in the park until it got dark.",
  "Cooked for three days at once.",
  "Wrote the plan on paper first. Clearer.",
  "Late film, short night. Fair trade.",
  "Lights out at eleven. Felt it in the morning.",
  "Said no to one meeting and yes to a walk.",
  "Fruit in the bag, so no snack from the machine.",
  "Finished the first notebook of Spanish words.",
  "Tried yoga. Fell over twice.",
  "Everything done by nine in the evening.",
  "One bad day is only one day.",
  "The first walk before work. Quiet streets.",
];
const WEEK_NOTES = [
  "Mornings work. Evenings need less phone.",
  "Three trainings done. Legs are proof.",
  "Busy week: kept the short list, dropped the rest.",
  "Best week of the summer.",
  "Friday is the weak day. Plan less for it.",
  "Reading before bed makes the next morning easier.",
  "Two evenings out, still five good mornings.",
  "Deep work before lunch, everything else after.",
  "Half a week is better than none.",
  "Water on the desk is water I drink.",
  "Slept seven hours every night but one.",
  "A slow start. Good enough.",
  "First full week with the list.",
];
const MONTH_NOTES = [
  "Finish the year with a walk every day.",
  "More sleep, less scrolling.",
  "Speak Spanish with someone, not only the book.",
  "Back to the short list after the holiday.",
  "Strength three times a week.",
  "Outside every day, whatever the weather.",
  "Read two books.",
  "Run ten kilometres once.",
  "Never miss twice.",
  "One song on the guitar, start to end.",
  "Get back up after the cold.",
  "Start the year small.",
  "Rest is part of the plan.",
  "Phone away by half past ten.",
  "Fruit before anything sweet.",
  "Plan the day before opening the mail.",
  "Keep it up in the heat.",
  "Learn to like mornings.",
  "Drink more water.",
  "One evening a week with nothing on it.",
  "Walk to work in spring.",
  "Read every evening, even one page.",
  "Medicine on time.",
  "Start small. One page is enough.",
];
const TODOS = ["Pay the electricity bill", "Call Mum", "Book the dentist", "Water the plants"];

const slug = (text: string) => text.toLowerCase().replaceAll(" ", "-");

export function showcaseData(today: string): AppData & { settings: object } {
  const next = random(2026);
  const dateOf = (ago: number) => shift(today, -ago);
  const stampOf = (ago: number, time = "07:00") => new Date(`${dateOf(ago)}T${time}`).toISOString();
  const born = { createdAt: stampOf(DAYS), updatedAt: stampOf(DAYS) };
  const out: AppData = { pages: [], sections: [], habits: [], entries: [], notes: [], todos: [] };

  PAGES.forEach(([name, emoji, color, sections], order) => {
    const pageId = slug(name);
    out.pages.push({ id: pageId, name, emoji, color, order, archivedAt: null, ...born });
    sections.forEach(([sectionName, sectionEmoji, people], sectionOrder) => {
      const sectionId = `${pageId}.${slug(sectionName)}`;
      out.sections.push({
        id: sectionId,
        pageId,
        name: sectionName,
        emoji: sectionEmoji,
        order: sectionOrder,
        collapsed: false,
        defaults: {},
        ...born,
      });
      people.forEach((person, habitOrder) => {
        const habit = habitOf(person, { pageId, sectionId, order: habitOrder });
        out.habits.push(habit);
        out.entries.push(...entriesOf(person, habit));
      });
    });
  });

  function habitOf(p: Person, place: Pick<Habit, "pageId" | "sectionId" | "order">): Habit {
    const start = p.begun ?? DAYS;
    const version = (from: number, plan: Plan): PlanVersion => ({
      from: dateOf(from),
      days: plan.days ?? EVERY_DAY,
      time: plan.time ?? { kind: "anytime" },
      doses: plan.doses ?? 1,
      ...(plan.doseTimes && { doseTimes: plan.doseTimes }),
      goal: plan.goal ?? { period: "day", target: 1 },
      points: 1,
    });
    return {
      id: p.id,
      ...place,
      name: p.name,
      emoji: p.emoji,
      color: p.color,
      plan: [version(start, p), ...(p.later ? [version(p.later.ago, { ...p, ...p.later })] : [])],
      reminder: { enabled: false, at: "start", nagAtEnd: false },
      startDate: dateOf(start),
      archivedAt: p.archived ? dateOf(p.archived) : null,
      createdAt: stampOf(start),
      updatedAt: stampOf(p.archived ?? start),
    };
  }

  function entriesOf(p: Person, habit: Habit): Entry[] {
    const entries: Entry[] = [];
    const first = p.begun ?? DAYS;
    const last = p.archived ?? 0;
    for (let ago = first; ago > last; ago--) {
      const date = dateOf(ago);
      const plan = habit.plan.findLast((v) => v.from <= date);
      if (!plan?.days.includes(weekday(date)) || within(ago, ILL)) continue;
      const updatedAt = stampOf(ago, "22:45");
      if (within(ago, AWAY)) {
        entries.push({ habitId: p.id, date, count: 0, skipped: true, doneAt: [], updatedAt });
        continue;
      }
      // Slowly better, with a wave of good and bad weeks, and a little less on Sundays.
      const grown = 1 - ago / DAYS;
      const mood = 0.1 * Math.sin(ago / 9) - 0.06 - (weekday(date) === 6 ? 0.1 : 0);
      const rate = p.from + (p.to - p.from) * grown + mood;
      const sure = p.streak !== undefined && ago <= p.streak;
      if (!sure && next() > rate) continue;
      const { doses, doseTimes } = plan;
      const count = doses > 1 && !sure && next() > 0.85 ? doses - 1 : doses;
      const time = plan.time.kind === "at" ? plan.time.time : null;
      const start = plan.time.kind === "window" ? plan.time.start : time;
      const doneAt = Array.from({ length: count }, (_, dose) => {
        const planned = doseTimes?.[dose] ?? start;
        // Mostly on time, and now and then an hour late.
        const minutes = next() < 0.12 ? 70 + next() * 60 : next() * 14;
        return planned
          ? new Date(Date.parse(stampOf(ago, planned)) + Math.round(minutes) * 60_000).toISOString()
          : null;
      });
      entries.push({ habitId: p.id, date, count, skipped: false, doneAt, updatedAt });
    }
    if (p.today) {
      const done = stampOf(0, p.today);
      entries.push({
        habitId: p.id,
        date: today,
        count: 1,
        skipped: false,
        doneAt: [done],
        updatedAt: done,
      });
    }
    return entries;
  }

  const note = (scope: "day" | "week" | "month", ago: number, text: string) => {
    const [createdAt, date] = [stampOf(ago, "21:30"), dateOf(ago)];
    const key = scope === "day" ? date : periodOf(scope, date);
    out.notes.push({ id: `${scope}-${key}`, scope, key, text, createdAt, updatedAt: createdAt });
  };
  DAY_NOTES.forEach((text, i) => {
    note("day", 1 + i * 18, text);
  });
  WEEK_NOTES.forEach((text, i) => {
    note("week", i * 56, text);
  });
  const months = new Set<string>();
  for (let ago = 0; ago < DAYS; ago++) {
    const month = periodOf("month", dateOf(ago));
    if (months.has(month)) continue;
    note("month", ago, MONTH_NOTES[months.size % MONTH_NOTES.length] ?? "");
    months.add(month);
  }
  TODOS.forEach((text, order) => {
    const ago = order < 2 ? 0 : order;
    out.todos.push({
      id: `todo-${order}`,
      date: dateOf(ago),
      text,
      done: order !== 1,
      order,
      createdAt: stampOf(ago),
      updatedAt: stampOf(ago),
    });
  });
  return { ...out, settings: {} };
}

export function showcaseFile(today: string): string {
  const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
  const now = new Date(`${today}T18:00:00Z`);
  return `${JSON.stringify(buildFile({ kind: "full", ...showcaseData(today) }, version, now))}\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const day = process.argv[2] ?? new Date().toLocaleDateString("sv");
  writeFileSync(FILE, showcaseFile(day));
  console.log(`${FILE}: two years up to ${day}`);
}
