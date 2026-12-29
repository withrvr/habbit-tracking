import type { Change } from "../../domain/analysis";

const ARROW = { up: "▲", down: "▼", same: "=", none: "" };
const WORD = { up: "up", down: "down", same: "the same", none: "nothing to compare with" };

const round = (n: number) => Math.round(n * 10) / 10;

/** "▲ 9 pp (+12.7%)": green for more, red for less. `pp` is for percentages. */
export function ChangeMark(props: { change: Change; pp?: boolean; short?: boolean }) {
  const { way, by, relative } = props.change;
  const size = `${round(Math.abs(by))}${props.pp ? " pp" : ""}`;
  const more = relative === null ? "new" : `${relative > 0 ? "+" : ""}${relative}%`;
  return (
    <span class={`change is-${way}`}>
      <span class="visually-hidden">
        {WORD[way]} {way === "up" || way === "down" ? size : ""}
      </span>
      <span aria-hidden="true">
        {way === "none" ? "–" : <i>{ARROW[way]}</i>}
        {(way === "up" || way === "down") && ` ${size}`}
      </span>
      {!props.short && (way === "up" || way === "down") && <small> ({more})</small>}
    </span>
  );
}
