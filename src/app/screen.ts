import { type ReadonlySignal, signal } from "@preact/signals";

/** A media query as a signal. */
export function media(query: string): ReadonlySignal<boolean> {
  const list = typeof matchMedia !== "undefined" ? matchMedia(query) : null;
  const on = signal(list?.matches ?? false);
  list?.addEventListener("change", (e) => {
    on.value = e.matches;
  });
  return on;
}

/** Room for the panel at the left. The same width as in styles/layout.css. */
export const wide = media("(min-width: 960px)");
