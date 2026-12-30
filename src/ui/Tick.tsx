import { Icon } from "./Icon";

/** A round box; "3/8" for something done several times a day. */
export const Tick = (props: { done: boolean; count: number; doses: number }) => (
  <span class={`tick ${!props.done && props.count > 0 ? "is-part" : ""}`} aria-hidden="true">
    {props.done ? (
      <Icon name="check" size={18} />
    ) : (
      props.count > 0 && `${props.count}/${props.doses}`
    )}
  </span>
);
