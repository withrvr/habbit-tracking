import type { ComponentChildren } from "preact";
import { Icon, type IconName } from "./Icon";

export function Action(props: {
  icon: IconName;
  onClick: () => void;
  children: ComponentChildren;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <li>
      <button
        type="button"
        class={`action ${props.danger ? "is-danger" : ""}`}
        disabled={props.disabled}
        onClick={props.onClick}
      >
        <Icon name={props.icon} size={20} />
        <span>{props.children}</span>
      </button>
    </li>
  );
}

export const ActionList = (props: { children: ComponentChildren }) => (
  <ul class="action-list">{props.children}</ul>
);
