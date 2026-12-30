import type { ComponentChildren } from "preact";
import { Fill } from "../../ui/Fill";
import { pct } from "./words";

export interface Tile {
  name: string;
  value: string;
  /** Below the number: the change, or what it counts. */
  note?: ComponentChildren;
}

/** "48%" on a bar as long as it says, with what it is below. */
export const BigBar = (props: { percent: number | null; children: ComponentChildren }) => (
  <div class="big-bar">
    <Fill across percent={props.percent}>
      <strong>{pct(props.percent)}</strong>
    </Fill>
    <p>{props.children}</p>
  </div>
);

export const Tiles = ({ list }: { list: Tile[] }) => (
  // Three beside each other on a wide screen, or all four.
  <dl class={`tiles ${list.length === 4 ? "is-four" : ""}`}>
    {list.map((t) => (
      <div key={t.name} class="tile">
        <dt>{t.name}</dt>
        <dd>
          <strong>{t.value}</strong>
          {t.note && <small>{t.note}</small>}
        </dd>
      </div>
    ))}
  </dl>
);
