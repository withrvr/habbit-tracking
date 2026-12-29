import type { ComponentChildren } from "preact";

export interface Tile {
  name: string;
  value: string;
  /** Below the number: the change, or what it counts. */
  note?: ComponentChildren;
}

export const Tiles = ({ list }: { list: Tile[] }) => (
  // Three beside each other on a wide screen, or all four.
  <dl class={`tiles ${list.length === 4 ? "is-four" : ""}`}>
    {list.map((t) => (
      <div key={t.name} class="card tile">
        <dt>{t.name}</dt>
        <dd>
          <strong>{t.value}</strong>
          {t.note && <small>{t.note}</small>}
        </dd>
      </div>
    ))}
  </dl>
);
