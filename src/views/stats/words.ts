/** "71%", or a dash when nothing was planned. */
export const pct = (n: number | null) => (n === null ? "–" : `${n}%`);

/** Past this many days a point of a line stands for a week. */
export const MAX_DAYS = 100;
