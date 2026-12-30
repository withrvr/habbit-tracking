import type { ComponentChildren } from "preact";

/**
 * A block that fills with the accent colour as far as `percent`, from below or from the left. What
 * is on it is drawn twice, once for each part, so its text can be read on both.
 */
export function Fill(props: {
  percent: number | null;
  across?: boolean;
  class?: string;
  children?: ComponentChildren;
}) {
  return (
    <div
      class={`fill ${props.across ? "is-across" : ""} ${props.class ?? ""}`}
      style={{ "--fill": `${props.percent ?? 0}%` }}
    >
      <div class="fill-in">{props.children}</div>
      <div class="fill-in fill-over" aria-hidden="true" inert>
        {props.children}
      </div>
    </div>
  );
}
