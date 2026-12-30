import { Plot } from "./plot";

/** A column per slot, with an optional line across at `mark`. */
export function Columns(props: {
  label: string;
  ticks: string[];
  names: string[];
  /** What the numbers are, for the tooltip. */
  name: string;
  tone: string;
  values: (number | null)[];
  max: number;
  format: (value: number) => string;
  mark?: { value: number; tone: string };
}) {
  const { name, tone, values, mark, ...plot } = props;
  return (
    <Plot {...plot} series={[{ name, tone, values }]}>
      {({ x, y, slot }, active) => {
        const width = Math.min(60, Math.max(2, slot - Math.min(6, slot * 0.3)));
        const bar = (i: number, height: number) => {
          const r = Math.min(10, width / 3, height);
          return `M${x(i) - width / 2},${y(0)}v${r - height}q0,${-r} ${r},${-r}h${width - 2 * r}q${r},0 ${r},${r}v${height - r}z`;
        };
        return (
          <>
            {/* What a full one would be. */}
            {values.map((v, i) =>
              v === null ? null : (
                <path key={plot.names[i]} class="column-room" d={bar(i, y(0) - y(plot.max))} />
              ),
            )}
            <g class={tone}>
              {values.map((v, i) => {
                if (v === null) return null;
                // Nothing done of something planned still shows as a sliver.
                return (
                  <path
                    key={plot.names[i]}
                    class={`column ${active !== null && active !== i ? "is-dim" : ""}`}
                    d={bar(i, Math.max(2, y(0) - y(v)))}
                  />
                );
              })}
            </g>
            {mark && (
              <line
                class={`line ${mark.tone}`}
                x1={x(0) - slot / 2}
                x2={x(plot.ticks.length - 1) + slot / 2}
                y1={y(mark.value)}
                y2={y(mark.value)}
              />
            )}
          </>
        );
      }}
    </Plot>
  );
}
