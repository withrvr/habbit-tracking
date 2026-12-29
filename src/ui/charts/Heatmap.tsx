import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { formatLong, monthName, periodOf, weekday, weekOrder } from "../../domain/dates";
import { DAY_NAMES } from "../../domain/plan";
import type { ISODate } from "../../domain/types";

const CELL = 13;
const STEP = CELL + 3;
const TOP = 18;
const LEFT = 30;

/** 0 for none, then four steps up to a full day. */
export const levelOf = (percent: number | null) =>
  percent === null
    ? null
    : percent === 0
      ? 0
      : percent < 50
        ? 1
        : percent < 80
          ? 2
          : percent < 100
            ? 3
            : 4;

/** A year of days: a column for each week, darker for more. It opens at the latest weeks. */
export function Heatmap(props: {
  label: string;
  dates: readonly ISODate[];
  percent: (date: ISODate) => number | null;
  onPick: (date: ISODate) => void;
}) {
  const { dates, percent } = props;
  const box = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<ISODate | null>(null);
  const order = weekOrder();
  const cells = useMemo(() => {
    let column = -1;
    let week = "";
    return dates.map((date) => {
      const key = periodOf("week", date);
      if (key !== week) {
        week = key;
        column += 1;
      }
      return { date, x: LEFT + column * STEP, y: TOP + order.indexOf(weekday(date)) * STEP };
    });
  }, [dates]);
  const values = useMemo(() => dates.map(percent), [dates, percent]);
  const width = (cells.at(-1)?.x ?? 0) + 2 * STEP;
  useEffect(() => {
    if (box.current) box.current.scrollLeft = width;
  }, [width]);
  const show = (i: number) => {
    const cell = cells[Math.min(cells.length - 1, Math.max(0, i))];
    if (!cell || !box.current) return;
    setActive(cell.date);
    // Keep it in view, with a week to spare on both sides.
    const { scrollLeft, clientWidth } = box.current;
    if (cell.x < scrollLeft + 2 * STEP) box.current.scrollLeft = cell.x - 2 * STEP;
    else if (cell.x + 2 * STEP > scrollLeft + clientWidth)
      box.current.scrollLeft = cell.x + 2 * STEP - clientWidth;
  };
  const say = (date: ISODate) => {
    const p = percent(date);
    return `${formatLong(date)}: ${p === null ? "nothing planned" : `${p}%`}`;
  };
  // Above the first whole week of each month.
  const months = cells.filter((c) => c.y === TOP && Number(c.date.slice(8)) <= 7);
  return (
    <>
      <div class="heatmap" ref={box}>
        {/* biome-ignore lint/a11y/useSemanticElements: one stop for the keyboard, not 365. */}
        <div
          class="heat-days"
          role="slider"
          tabIndex={0}
          aria-label={props.label}
          aria-valuemin={1}
          aria-valuemax={dates.length}
          aria-valuenow={(active ? dates.indexOf(active) : dates.length - 1) + 1}
          aria-valuetext={say(active ?? dates.at(-1) ?? "")}
          onFocus={() => setActive((a) => a ?? dates.at(-1) ?? null)}
          onPointerLeave={() => setActive(null)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && active) props.onPick(active);
            const i = active ? dates.indexOf(active) : dates.length - 1;
            const to = {
              ArrowLeft: i - 7,
              ArrowRight: i + 7,
              ArrowUp: i - 1,
              ArrowDown: i + 1,
              Home: 0,
              End: dates.length - 1,
            }[e.key];
            if (to === undefined) return;
            e.preventDefault();
            show(to);
          }}
        >
          <svg width={width} height={TOP + 7 * STEP} aria-hidden="true">
            {order.map((d, i) =>
              i % 2 === 0 ? (
                <text key={d} class="axis" x={0} y={TOP + i * STEP + 11}>
                  {DAY_NAMES[d]}
                </text>
              ) : null,
            )}
            {months.map((c) => (
              <text key={c.date} class="axis" x={c.x} y={11}>
                {monthName(c.date)}
              </text>
            ))}
            {cells.map((c, i) => {
              const level = levelOf(values[i] ?? null);
              return (
                // biome-ignore lint/a11y/noStaticElementInteractions: keys work on the whole chart.
                // biome-ignore lint/a11y/useKeyWithClickEvents: keys work on the whole chart.
                <rect
                  key={c.date}
                  class={`heat ${level === null ? "is-none" : `is-${level}`} ${c.date === active ? "is-active" : ""}`}
                  x={c.x}
                  y={c.y}
                  width={CELL}
                  height={CELL}
                  rx={3}
                  onPointerEnter={() => setActive(c.date)}
                  onClick={() => props.onPick(c.date)}
                />
              );
            })}
          </svg>
        </div>
      </div>
      <div class="heat-foot">
        <span class="muted small" aria-hidden="true">
          {active ? say(active) : "Tap a day to open it."}
        </span>
        <span class="heat-scale" aria-hidden="true">
          0%{" "}
          {[0, 1, 2, 3, 4].map((l) => (
            <i key={l} class={`heat-key is-${l}`} />
          ))}{" "}
          100%
        </span>
      </div>
    </>
  );
}
