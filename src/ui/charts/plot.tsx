import "../../styles/charts.css";
import type { ComponentChildren, RefObject } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";

/** What the line and column charts share: size, axis, crosshair, tooltip and keys. */

export const HEIGHT = 200;
const PAD = { top: 12, right: 18, bottom: 26, left: 46 };

export interface Series {
  name: string;
  tone: string;
  /** Null leaves a gap. */
  values: (number | null)[];
}

/** The width of an element, followed as the window changes. */
export function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const seen = new ResizeObserver(() => setWidth(el.clientWidth));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return width;
}

/** A round number at or above `max` that divides into four even steps. */
export function niceMax(max: number): number {
  if (max <= 0) return 4;
  const size = 10 ** Math.floor(Math.log10(max / 4));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * size * 4 >= max) ?? 10;
  // Points and counts are whole: no 0.5 steps on small charts.
  return Math.max(4, step * size * 4);
}

/** At most `room` labels, evenly spread and always with the last one. */
export function spreadLabels(count: number, room: number): number[] {
  const every = Math.max(1, Math.ceil(count / Math.max(1, room)));
  const list: number[] = [];
  for (let i = count - 1; i >= 0; i -= every) list.unshift(i);
  return list;
}

export interface Frame {
  /** The middle of slot `i`. */
  x: (i: number) => number;
  y: (value: number) => number;
  slot: number;
}

export function Plot(props: {
  label: string;
  /** Under the axis, and long in the tooltip. */
  ticks: string[];
  names: string[];
  series: Series[];
  max: number;
  format: (value: number) => string;
  children: (frame: Frame, active: number | null) => ComponentChildren;
}) {
  const { ticks, names, series, max, format } = props;
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const [active, setActive] = useState<number | null>(null);
  const count = ticks.length;
  const slot = Math.max(0, width - PAD.left - PAD.right) / Math.max(1, count);
  // What the longest name takes, with some air.
  const room = 14 + 7 * Math.max(...ticks.map((t) => t.length));
  const inner = HEIGHT - PAD.top - PAD.bottom;
  const frame: Frame = {
    x: (i) => PAD.left + slot * (i + 0.5),
    y: (v) => PAD.top + inner * (1 - Math.min(v, max) / max),
    slot,
  };
  const at = active !== null && active < count ? active : null;
  const nearest = (clientX: number) => {
    const left = box.current?.getBoundingClientRect().left ?? 0;
    const i = Math.floor((clientX - left - PAD.left) / slot);
    return Math.min(count - 1, Math.max(0, i));
  };
  const lines = at === null ? [] : series.filter((s) => s.values[at] != null);
  const tip =
    at === null
      ? ""
      : [names[at], ...lines.map((s) => `${s.name} ${format(s.values[at] ?? 0)}`)].join(", ");
  return (
    <div class="plot" ref={box}>
      {width > 0 && (
        <div
          class="plot-hit"
          role="slider"
          tabIndex={0}
          aria-label={props.label}
          aria-valuemin={1}
          aria-valuemax={count}
          aria-valuenow={(at ?? count - 1) + 1}
          aria-valuetext={tip || names[count - 1]}
          onPointerMove={(e) => setActive(nearest(e.clientX))}
          onPointerDown={(e) => setActive(nearest(e.clientX))}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive((a) => a ?? count - 1)}
          onBlur={() => setActive(null)}
          onKeyDown={(e) => {
            const to = { ArrowLeft: (at ?? count) - 1, ArrowRight: (at ?? -1) + 1, Home: 0 };
            const next = e.key === "End" ? count - 1 : to[e.key as keyof typeof to];
            if (e.key === "Escape") setActive(null);
            if (next === undefined) return;
            e.preventDefault();
            setActive(Math.min(count - 1, Math.max(0, next)));
          }}
        >
          <svg width={width} height={HEIGHT} aria-hidden="true">
            {[0, 0.25, 0.5, 0.75, 1].map((f) => (
              <g key={f}>
                <line
                  class="gridline"
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={frame.y(f * max)}
                  y2={frame.y(f * max)}
                />
                {f % 0.5 === 0 && (
                  <text class="axis" x={PAD.left - 6} y={frame.y(f * max) + 4} text-anchor="end">
                    {format(f * max)}
                  </text>
                )}
              </g>
            ))}
            {spreadLabels(count, (width - PAD.left) / room).map((i) => (
              <text key={i} class="axis" x={frame.x(i)} y={HEIGHT - 8} text-anchor="middle">
                {ticks[i]}
              </text>
            ))}
            {at !== null && (
              <line
                class="crosshair"
                x1={frame.x(at)}
                x2={frame.x(at)}
                y1={PAD.top}
                y2={HEIGHT - PAD.bottom}
              />
            )}
            {props.children(frame, at)}
          </svg>
          {at !== null && (
            <div
              class={`tooltip ${frame.x(at) > width / 2 ? "is-left" : ""}`}
              style={`--x:${frame.x(at)}px`}
              aria-hidden="true"
            >
              <small>{names[at]}</small>
              {lines.map((s) => (
                <span key={s.name}>
                  <i class={`key key-line ${s.tone}`} />{" "}
                  <strong>{format(s.values[at] ?? 0)}</strong> {s.name}
                </span>
              ))}
              {lines.length === 0 && <span>Nothing planned</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
