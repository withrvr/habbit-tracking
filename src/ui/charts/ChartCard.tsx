import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";

export interface LegendItem {
  name: string;
  /** A class of charts.css that sets the colour. */
  tone: string;
  mark: "line" | "box";
}

export interface TableData {
  head: string[];
  rows: (string | number)[][];
}

/** A chart with its title, legend and controls. Every chart can be read as a table instead. */
export function ChartCard(props: {
  title: string;
  hint?: string;
  legend?: LegendItem[];
  controls?: ComponentChildren;
  table: TableData;
  children: ComponentChildren;
}) {
  const [asTable, setAsTable] = useState(false);
  const { legend = [], table } = props;
  return (
    <section class="card chart-card" aria-label={props.title}>
      <header class="chart-head">
        <h2>{props.title}</h2>
        <button
          type="button"
          class="link-btn"
          aria-pressed={asTable}
          onClick={() => setAsTable(!asTable)}
        >
          {asTable ? "Chart" : "Table"}
        </button>
      </header>
      {props.controls && <div class="chart-controls">{props.controls}</div>}
      {asTable ? (
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                {table.head.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, i) =>
                    i === 0 ? (
                      <th key={table.head[i]} scope="row">
                        {cell}
                      </th>
                    ) : (
                      <td key={table.head[i]}>{cell}</td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          {legend.length > 1 && (
            <ul class="legend">
              {legend.map((l) => (
                <li key={l.name}>
                  <span class={`key key-${l.mark} ${l.tone}`} aria-hidden="true" /> {l.name}
                </li>
              ))}
            </ul>
          )}
          {props.children}
        </>
      )}
      {props.hint && <p class="hint">{props.hint}</p>}
    </section>
  );
}
