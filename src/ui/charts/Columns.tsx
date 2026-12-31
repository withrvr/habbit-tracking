import { useId } from "preact/hooks";
import { settings } from "../../state/app";
import { Plot } from "./plot";

/** Narrower than this a wave is only noise. */
const WAVY = 14;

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
  const id = useId();
  return (
    <Plot {...plot} series={[{ name, tone, values }]}>
      {({ x, y, slot }, active) => {
        const width = Math.min(60, Math.max(2, slot - Math.min(6, slot * 0.3)));
        const bar = (i: number, height: number) => {
          const r = Math.min(10, width / 3, height);
          return `M${x(i) - width / 2},${y(0)}v${r - height}q0,${-r} ${r},${-r}h${width - 2 * r}q${r},0 ${r},${r}v${height - r}z`;
        };
        /** The same column with a surface of water: from one wave left of it to one right of it. */
        const water = (i: number, height: number) => {
          const half = width / 2;
          const crest = Math.min(3, height / 2);
          const waves = `q${half / 2},${-2 * crest} ${half},0t${half},0`;
          return `M${x(i) - 3 * half},${y(0) - height}${waves.repeat(2)}V${y(0)}h${-4 * half}z`;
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
                const dim = active !== null && active !== i ? "is-dim" : "";
                if (v <= 0 || v >= plot.max || width < WAVY || !settings.value.water)
                  // Nothing done of something planned still shows as a sliver.
                  return (
                    <path
                      key={plot.names[i]}
                      class={`column ${dim}`}
                      d={bar(i, Math.max(2, y(0) - y(v)))}
                    />
                  );
                return (
                  <g key={plot.names[i]} class={`column ${dim}`} clip-path={`url(#${id}${i})`}>
                    <clipPath id={`${id}${i}`}>
                      <path d={bar(i, y(0) - y(plot.max))} />
                    </clipPath>
                    <path
                      class="column-water"
                      style={{ "--long": `${width}px`, "--from": `${-i}s` }}
                      d={water(i, y(0) - y(v))}
                    />
                  </g>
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
