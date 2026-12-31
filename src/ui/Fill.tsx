import type { ComponentChildren } from "preact";

/**
 * A block that fills with the accent colour as far as `percent`, from below or from the left, with
 * waves where the full part ends. What is on it is drawn twice, once for each part, so its text can
 * be read on both.
 */
export function Fill(props: {
  percent: number | null;
  across?: boolean;
  class?: string;
  children?: ComponentChildren;
}) {
  const level = (props.percent ?? 0) / 100;
  return (
    <div
      class={`fill ${props.across ? "is-across" : ""} ${level % 1 ? "" : "is-still"} ${props.class ?? ""}`}
      style={{ "--level": level }}
    >
      <div class="fill-in">{props.children}</div>
      <div class="fill-over water" aria-hidden="true" inert>
        <div class="fill-in">{props.children}</div>
      </div>
    </div>
  );
}
