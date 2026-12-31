/**
 * A realistic, repeatable data set: three pages and `days` days of ticks up to `today`.
 * Used by scripts/drive.mjs, the pictures in design/ and the end-to-end tests. Never shipped.
 */
import { periodOf } from "../src/domain/dates.ts";
import type {
  Entry,
  Goal,
  Habit,
  HabitTime,
  Note,
  Page,
  PlanVersion,
  Section,
  Todo,
} from "../src/domain/types";

export interface DemoData {
  pages: Page[];
  sections: Section[];
  habits: Habit[];
  entries: Entry[];
  notes: Note[];
  todos: Todo[];
  settings: object;
  /** What the app remembers about itself. */
  meta?: object;
}

interface DemoHabit {
  id: string;
  name: string;
  emoji: string;
  color: string;
  /** How often it was done, 0 to 1. */
  rate: number;
  goal?: Goal;
  days?: PlanVersion["days"];
  time?: HabitTime;
  doses?: number;
  doseTimes?: string[];
}
interface DemoPage extends Pick<Page, "id" | "name" | "emoji" | "color"> {
  sections: (Pick<Section, "id" | "name" | "emoji"> & { habits: DemoHabit[] })[];
}

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const shift = (date: string, by: number) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + by);
  return iso(d);
};
export const weekday = (date: string) =>
  ((new Date(`${date}T12:00:00`).getDay() + 6) % 7) as PlanVersion["days"][number];
const ALL: PlanVersion["days"] = [0, 1, 2, 3, 4, 5, 6];

const PAGES: DemoPage[] = [
  {
    id: "daily",
    name: "Daily",
    emoji: "📄",
    color: "green",
    sections: [
      {
        id: "morning",
        name: "Morning",
        emoji: "☀️",
        habits: [
          { id: "wake", name: "Wake", emoji: "⏰", color: "red", time: at("06:00"), rate: 0.85 },
          { id: "coffee", name: "Black coffee", emoji: "☕", color: "amber", rate: 0.95 },
          { id: "walk", name: "Walk 30 minutes", emoji: "🚶", color: "green", rate: 0.7 },
        ],
      },
      {
        id: "office",
        name: "Before office",
        emoji: "🏢",
        habits: [
          { id: "vitamins", name: "Vitamins", emoji: "💊", color: "pink", rate: 0.8 },
          {
            id: "news",
            name: "News & article",
            emoji: "📰",
            color: "teal",
            days: [0, 1, 2, 3, 4],
            rate: 0.6,
          },
        ],
      },
      {
        id: "night",
        name: "Night",
        emoji: "🌙",
        habits: [
          {
            id: "read",
            name: "किताब पढ़ना (read)",
            emoji: "📖",
            color: "purple",
            time: range("21:00", "23:00"),
            rate: 0.65,
          },
          {
            id: "sleep",
            name: "Sleep",
            emoji: "😴",
            color: "indigo",
            time: at("23:00"),
            rate: 0.6,
          },
        ],
      },
    ],
  },
  {
    id: "gym",
    name: "Gym",
    emoji: "🏋️",
    color: "purple",
    sections: [
      {
        id: "workout",
        name: "General",
        emoji: "",
        habits: [
          {
            id: "strength",
            name: "Strength",
            emoji: "🏋️",
            color: "purple",
            days: [0, 2, 4],
            time: range("18:00", "20:00"),
            rate: 0.8,
          },
          { id: "cardio", name: "Cardio", emoji: "🏃", color: "red", days: [1, 3], rate: 0.55 },
          {
            id: "stretch",
            name: "Stretching",
            emoji: "🧘",
            color: "teal",
            rate: 0.7,
            goal: { period: "week", target: 4 },
          },
        ],
      },
    ],
  },
  {
    id: "medicine",
    name: "Medicine",
    emoji: "💊",
    color: "pink",
    sections: [
      {
        id: "medicines",
        name: "General",
        emoji: "",
        habits: [
          {
            id: "metformin",
            name: "Metformin",
            emoji: "💊",
            color: "blue",
            doses: 2,
            doseTimes: ["08:00", "20:00"],
            rate: 0.9,
          },
          {
            id: "vitamin-d",
            name: "Vitamin D",
            emoji: "🌞",
            color: "orange",
            days: [6],
            rate: 0.9,
          },
        ],
      },
    ],
  },
];

function at(time: string): HabitTime {
  return { kind: "at", time };
}
function range(start: string, end: string): HabitTime {
  return { kind: "window", start, end };
}

/** A small seeded generator, so the same call always gives the same ticks. */
export function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Data in the backup format's shape: { pages, sections, habits, entries, notes, settings }. */
/** When a habit with a time was ticked: mostly on time, sometimes late. Null without a time. */
function tickedAt(plan: PlanVersion, dose: number, date: string, day: number): string | null {
  const { time } = plan;
  const start =
    plan.doseTimes?.[dose] ??
    (time.kind === "at" ? time.time : time.kind === "window" ? time.start : null);
  if (!start) return null;
  const at = new Date(`${date}T${start}:00`);
  at.setMinutes(at.getMinutes() + ((day * 17) % 45));
  return at.toISOString();
}

export function demoData(today: string, days = 75): DemoData {
  const start = shift(today, -days);
  const stamp = `${start}T06:00:00.000Z`;
  const out: DemoData = {
    pages: [],
    sections: [],
    habits: [],
    entries: [],
    notes: [
      {
        id: "note-day",
        scope: "day",
        key: today,
        text: "Slept late. Coffee after 4 pm was a mistake.",
        createdAt: `${today}T07:30:00.000Z`,
        updatedAt: `${today}T07:30:00.000Z`,
      },
      {
        id: "note-week",
        scope: "week",
        key: periodOf("week", today),
        text: "इस हफ्ते: चलना हर दिन 🚶\nAim for 4 gym days.",
        createdAt: `${shift(today, -2)}T07:00:00.000Z`,
        updatedAt: `${shift(today, -2)}T07:00:00.000Z`,
      },
      {
        id: "note-month",
        scope: "month",
        key: periodOf("month", today),
        text: "Theme of the month: sleep by 23:00.",
        createdAt: `${today.slice(0, 7)}-01T06:00:00.000Z`,
        updatedAt: `${today.slice(0, 7)}-01T06:00:00.000Z`,
      },
    ],
    todos: ["Pay the electricity bill", "Call the dentist"].map((text, order) => ({
      id: `todo-${order}`,
      date: today,
      text,
      done: order === 0,
      order,
      createdAt: stamp,
      updatedAt: stamp,
    })),
    settings: {},
  };
  const next = random(7);
  PAGES.forEach((p, order) => {
    const { sections, ...page } = p;
    out.pages.push({ ...page, order, archivedAt: null, createdAt: stamp, updatedAt: stamp });
    sections.forEach((s, sectionOrder) => {
      const { habits, ...section } = s;
      out.sections.push({
        ...section,
        pageId: p.id,
        order: sectionOrder,
        collapsed: false,
        defaults: {},
        createdAt: stamp,
        updatedAt: stamp,
      });
      habits.forEach((h, habitOrder) => {
        const plan: PlanVersion = {
          from: start,
          days: h.days ?? ALL,
          time: h.time ?? { kind: "anytime" },
          doses: h.doses ?? 1,
          ...(h.doseTimes ? { doseTimes: h.doseTimes } : {}),
          goal: h.goal ?? { period: "day", target: 1 },
          points: 1,
        };
        out.habits.push({
          id: h.id,
          pageId: p.id,
          sectionId: s.id,
          name: h.name,
          emoji: h.emoji,
          color: h.color,
          order: habitOrder,
          plan: [plan],
          reminder: { enabled: false, at: "start", nagAtEnd: false },
          startDate: start,
          archivedAt: null,
          createdAt: stamp,
          updatedAt: stamp,
        });
        for (let i = 0; i < days; i++) {
          const date = shift(start, i);
          if (!plan.days.includes(weekday(date)) || next() > h.rate) continue;
          const count = plan.doses > 1 && next() > 0.8 ? 1 : plan.doses;
          const updatedAt = `${date}T12:00:00.000Z`;
          out.entries.push({
            habitId: h.id,
            date,
            count,
            skipped: false,
            doneAt: Array.from({ length: count }, (_, dose) => tickedAt(plan, dose, date, i)),
            updatedAt,
          });
        }
      });
    });
  });
  // One day off, so every kind of cell shows.
  const off = out.entries.find((e) => e.habitId === "walk" && e.date === shift(today, -1));
  if (off) Object.assign(off, { count: 0, skipped: true, doneAt: [] });
  return out;
}

/** Runs in the page: writes `data` into the app's IndexedDB, creating it if needed. */
export async function writeToIndexedDB(data: DemoData): Promise<void> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("habit-tracker");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const stores = (["pages", "sections", "habits", "entries", "notes", "todos"] as const).filter(
    (s) => db.objectStoreNames.contains(s),
  );
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([...stores, "kv"], "readwrite");
    for (const name of stores) for (const row of data[name] ?? []) tx.objectStore(name).put(row);
    for (const group of ["settings", "meta"] as const)
      for (const [k, v] of Object.entries(data[group] ?? {}))
        tx.objectStore("kv").put(v, `${group}.${k}`);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
