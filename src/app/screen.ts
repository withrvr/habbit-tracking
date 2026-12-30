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

/**
 * Marks what has been scrolled sideways. At its start, base.css lets a finger push a row one way
 * only: pushed past the start, Chromium now and then goes back a page, `overscroll-behavior` or not.
 */
export function watchSideways(): void {
  const mark = ({ target }: Event) =>
    target instanceof HTMLElement && target.toggleAttribute("data-moved", target.scrollLeft > 0);
  document.addEventListener("scroll", mark, { capture: true, passive: true });
}

/** Room for the panel at the left. The same width as in styles/layout.css. */
export const wide = media("(min-width: 960px)");
