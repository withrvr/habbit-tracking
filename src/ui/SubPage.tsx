import type { ComponentChildren } from "preact";
import { back } from "../app/router";
import { Icon } from "./Icon";

/** A screen behind the Menu, with a way back. */
export const SubPage = (props: { title: string; children: ComponentChildren }) => (
  <div class="menu">
    <header class="sub-head">
      <button type="button" class="icon-btn" aria-label="Back" onClick={() => back("#/menu")}>
        <Icon name="back" />
      </button>
      <h1 class="page-heading">{props.title}</h1>
    </header>
    {props.children}
  </div>
);
