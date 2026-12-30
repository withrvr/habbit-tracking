import { useLayoutEffect } from "preact/hooks";
import type { ISODate } from "../../domain/types";
import {
  activePages,
  currentPageId,
  habits,
  pagesFrom,
  selectedPageId,
  today,
} from "../../state/app";
import { score } from "../../state/scores";
import { openSheet } from "../../state/sheet";
import { useSortable } from "../../ui/drag/sortable";

/** Page switcher, with each page's count over `dates`. Long-press or right-click a page for its actions. */
export function PageChips(props: { dates: readonly ISODate[] }) {
  const { dates } = props;
  const current = currentPageId.value;
  const several = pagesFrom(dates[0] ?? today.value, "all").length > 1;
  const hold = useSortable({
    onMenu: (item) => openSheet({ kind: "page", id: item.id }),
  });
  // The page that is shown can be one of many, off to the side.
  useLayoutEffect(() => {
    const inner = hold.ref.current;
    const [chips, chip] = [inner?.parentElement, inner?.querySelector<HTMLElement>(".is-on")];
    if (!chips || !chip) return;
    const [box, own] = [chips.getBoundingClientRect(), chip.getBoundingClientRect()];
    if (own.left < box.left || own.right > box.right)
      chips.scrollLeft += own.left - box.left - (box.width - own.width) / 2;
  }, [current]);
  // One page needs no choice.
  if (!several) return null;
  return (
    <div class="chip-row">
      <nav class="chips" aria-label="Pages">
        <div class="chips-inner" ref={hold.ref}>
          {activePages.value.map((p) => {
            const s = score(
              habits.value.filter((h) => h.pageId === p.id),
              dates,
            );
            return (
              <button
                key={p.id}
                type="button"
                data-sort-source
                class={`chip ${current === p.id ? "is-on" : ""}`}
                aria-pressed={current === p.id}
                {...hold.press({ kind: "page", id: p.id }, () => {
                  selectedPageId.value = p.id;
                })}
              >
                {p.emoji} {p.name}{" "}
                <span class="chip-count">
                  {s.done}/{s.planned}
                </span>
              </button>
            );
          })}
          {/* A page archived since still has its days. */}
          {several && (
            <button
              type="button"
              class={`chip ${current === "all" ? "is-on" : ""}`}
              aria-pressed={current === "all"}
              onClick={() => {
                selectedPageId.value = "all";
              }}
            >
              All
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}
