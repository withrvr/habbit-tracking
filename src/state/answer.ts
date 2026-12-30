import type { Op, Snapshot } from "../db/store";
import { addDays, minutesNow, todayISO } from "../domain/dates";
import type { GetEntry } from "../domain/goals";
import { planOn } from "../domain/plan";
import { isWanted, moment, type Notice, noticeId, withDose } from "../domain/schedule";
import { timing } from "../domain/times";
import { DEFAULT_SETTINGS, type Entry, type Habit } from "../domain/types";

/**
 * What a button of a reminder does to the data. Used by the service worker, where there are no
 * signals, and by the app when it shows the reminder itself.
 */
export function answer(
  action: "done" | "snooze",
  notice: Notice,
  data: { habits: Habit[]; getEntry: GetEntry } & Pick<Snapshot, "settings" | "meta">,
  now = new Date(),
): Op[] {
  const settings = { ...DEFAULT_SETTINGS, ...data.settings };
  const habit = data.habits.find((h) => h.id === notice.habitId);
  // Done or skipped in the meantime, or deleted.
  if (!habit || !isWanted(notice, habit, data.getEntry)) return [];
  const today = todayISO(now, settings.dayStartHour);
  const minutes = minutesNow(now, settings.dayStartHour);
  if (action === "snooze") {
    const at = moment(today, minutes) - moment(notice.date, 0) + settings.snoozeMinutes;
    const others = (data.meta.snoozed ?? []).filter(
      (n) => noticeId(n) !== noticeId(notice) && n.date >= addDays(today, -1),
    );
    return [{ type: "meta", patch: { snoozed: [...others, { ...notice, at }] } }];
  }
  const entry = data.getEntry(habit.id, notice.date);
  // A tick for a day that is over says nothing about when it was done.
  const live =
    notice.date === today ||
    (notice.date === addDays(today, -1) &&
      timing(planOn(habit, notice.date), entry, 1, minutes, settings) === "due");
  const updatedAt = now.toISOString();
  const time = { doneAt: live ? updatedAt : null, updatedAt };
  const value = withDose(habit, notice.date, entry, time);
  if (!value) return [];
  // Ticked in the app at the same moment: only a dose that is still missing is added.
  const join = (theirs: Entry) =>
    (isWanted(notice, habit, (id, date) =>
      id === habit.id && date === notice.date ? theirs : data.getEntry(id, date),
    )
      ? withDose(habit, notice.date, theirs, time)
      : null) ?? theirs;
  const over = { seen: entry, join };
  return [{ type: "put", store: "entries", value, over }];
}
