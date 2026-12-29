import { type Frame, Plot, type Series } from "./plot";

type Point = [number, number];

/** The stretches without a gap, as points. */
function stretches(values: (number | null)[], { x, y }: Frame): Point[][] {
  const out: Point[][] = [];
  let open = false;
  values.forEach((v, i) => {
    if (v === null) open = false;
    else if (open) out.at(-1)?.push([x(i), y(v)]);
    else {
      out.push([[x(i), y(v)]]);
      open = true;
    }
  });
  return out;
}
const path = (points: Point[]) =>
  points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");

/**
 * Lines over time. `gap` shades the space between the first two series; `dotted` continues
 * one of them into the future.
 */
export function LineChart(props: {
  label: string;
  ticks: string[];
  names: string[];
  series: Series[];
  max: number;
  format: (value: number) => string;
  gap?: boolean;
  dotted?: { tone: string; from: [number, number]; to: [number, number] } | null;
}) {
  const { series, gap, dotted, ...plot } = props;
  return (
    <Plot {...plot} series={series}>
      {(frame, active) => (
        <>
          {gap && series[0] && series[1] && (
            <path class={`gap ${series[0].tone}`} d={between(series[0], series[1], frame)} />
          )}
          {series.map((s) => {
            const parts = stretches(s.values, frame);
            const last = s.values.findLastIndex((v) => v !== null);
            const shown = active ?? last;
            const value = s.values[shown];
            return (
              <g key={s.name} class={s.tone}>
                <path class="line" d={parts.map(path).join("")} />
                {/* A day on its own between two gaps would leave no line at all. */}
                {parts
                  .filter((p) => p.length === 1)
                  .map(([p]) => p && <circle key={p[0]} class="lone" cx={p[0]} cy={p[1]} r={2} />)}
                {value != null && (
                  <circle class="dot" cx={frame.x(shown)} cy={frame.y(value)} r={4} />
                )}
              </g>
            );
          })}
          {dotted && (
            <path
              class={`line is-dotted ${dotted.tone}`}
              d={path([dotted.from, dotted.to].map(([i, v]): Point => [frame.x(i), frame.y(v)]))}
            />
          )}
        </>
      )}
    </Plot>
  );
}

/** The area between two series, over the days that have both. */
function between(a: Series, b: Series, { x, y }: Frame): string {
  const days = a.values.flatMap((v, i) => (v === null || b.values[i] == null ? [] : [i]));
  if (days.length < 2) return "";
  const top = days.map((i): Point => [x(i), y(a.values[i] ?? 0)]);
  const back = days.toReversed().map((i): Point => [x(i), y(b.values[i] ?? 0)]);
  return `${path(top)}L${path(back).slice(1)}Z`;
}
