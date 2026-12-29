import { onTime, perfectDays } from "../domain/analysis";
import type { Habit, ISODate } from "../domain/types";
import { getEntry, settings } from "./app";
import { score, sharesOf } from "./scores";

/** The figures of Stats and Compare for some habits over some days. */
export const figures = (list: Habit[], dates: readonly ISODate[]) => ({
  score: score(list, dates),
  perfect: perfectDays(list.map(sharesOf), dates),
  onTime: onTime(list, dates, getEntry, settings.value),
});
