import { newId } from "./factory";
import {
  type DayPart,
  DEFAULT_SETTINGS,
  type Habit,
  type HabitTime,
  type Page,
  type PlanVersion,
  type Section,
  type Template,
} from "./types";

/** A page as something to start from: its habits as they are planned today, without ticks. */
export function toTemplate(
  p: Page,
  sections: Section[],
  habits: Habit[],
  planToday: (h: Habit) => PlanVersion,
  dayParts: DayPart[],
): Template {
  const standard = new Set(DEFAULT_SETTINGS.dayParts.map((d) => d.id));
  /** Someone else does not have parts of the day made here: give them the hours. */
  const portable = (t: HabitTime): HabitTime => {
    if (t.kind !== "part" || standard.has(t.partId)) return t;
    const own = dayParts.find((d) => d.id === t.partId);
    return own ? { kind: "window", start: own.start, end: own.end } : { kind: "anytime" };
  };
  return {
    id: newId(),
    name: p.name,
    emoji: p.emoji,
    color: p.color,
    description: "Saved from your page.",
    sections: sections.map((s) => ({
      name: s.name,
      emoji: s.emoji,
      defaults: {
        ...s.defaults,
        ...(s.defaults.time ? { time: portable(s.defaults.time) } : {}),
      },
      habits: habits
        .filter((h) => h.sectionId === s.id && h.archivedAt === null)
        .map((h) => {
          const { from: _, ...plan } = planToday(h);
          return {
            name: h.name,
            emoji: h.emoji,
            color: h.color,
            plan: { ...plan, time: portable(plan.time) },
          };
        }),
    })),
  };
}
