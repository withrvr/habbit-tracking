import { signal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import type { ISODate } from "../../domain/types";
import { settings } from "../../state/app";

/**
 * Hold, then drag (PRODUCT §8), for any list that marks its elements:
 *
 *   data-sort-section="<section id>" data-sort-page="<page id>"  around a section
 *   data-sort-habit="<habit id>"                                 on each habit row in it
 *   data-sort-end                                                optional: where "last" goes
 *
 * The dragged row stays in place, faded. A copy follows the pointer and a line shows where
 * it will land. Positions are read from the page itself, so scrolling needs no bookkeeping.
 */

/** A `fixed` item, and a grid `cell`, has a menu but cannot be dragged. */
export interface SortItem {
  kind: "habit" | "section" | "page" | "cell";
  id: string;
  /** The day a cell is for. */
  date?: ISODate;
  fixed?: boolean;
}

export interface DropTarget {
  /** The section a habit lands in, or the page a section lands in. */
  parentId: string;
  /** Land before this one; null means last. */
  beforeId: string | null;
  line: { left: number; top: number; width: number };
}

interface Drag {
  item: SortItem;
  target: DropTarget | null;
}

export const dragging = signal<Drag | null>(null);

interface Slot {
  parentId: string;
  beforeId: string | null;
  y: number;
  box: DOMRect;
}

const all = (root: ParentNode, selector: string) => [
  ...root.querySelectorAll<HTMLElement>(selector),
];

function habitSlots(root: HTMLElement): Slot[] {
  return all(root, "[data-sort-section]").flatMap((section) => {
    const parentId = section.dataset.sortSection ?? "";
    const box = section.getBoundingClientRect();
    const rows = all(section, "[data-sort-habit]");
    const slots = rows.map((row) => ({
      parentId,
      beforeId: row.dataset.sortHabit ?? null,
      y: row.getBoundingClientRect().top,
      box,
    }));
    const end = section.querySelector<HTMLElement>("[data-sort-end]") ?? rows.at(-1) ?? section;
    return [...slots, { parentId, beforeId: null, y: end.getBoundingClientRect().bottom, box }];
  });
}

function sectionSlots(root: HTMLElement): Slot[] {
  const sections = all(root, "[data-sort-section]");
  return sections.flatMap((section, i) => {
    const parentId = section.dataset.sortPage ?? "";
    const box = section.getBoundingClientRect();
    const before = { parentId, beforeId: section.dataset.sortSection ?? null, y: box.top, box };
    const isLast = sections[i + 1]?.dataset.sortPage !== parentId;
    return isLast ? [before, { parentId, beforeId: null, y: box.bottom, box }] : [before];
  });
}

function pageSlots(root: HTMLElement): Slot[] {
  const rows = all(root, "[data-sort-page-row]");
  const slots = rows.map((row): Slot => {
    const box = row.getBoundingClientRect();
    return { parentId: "", beforeId: row.dataset.sortPageRow ?? null, y: box.top, box };
  });
  const last = slots.at(-1);
  return last ? [...slots, { ...last, beforeId: null, y: last.box.bottom }] : [];
}

const SLOTS = { habit: habitSlots, section: sectionSlots, page: pageSlots, cell: () => [] };

interface Point {
  x: number;
  y: number;
}

/** How far `x` is from the sides of a box: 0 inside it. */
const beside = (box: DOMRect, x: number) => Math.max(box.left - x, x - box.right, 0);

const holds = (el: Element | null, { x, y }: Point) => {
  const box = el?.getBoundingClientRect();
  return box !== undefined && beside(box, x) === 0 && y >= box.top && y <= box.bottom;
};

/**
 * Null while over the row being dragged or a place nothing can be put: then it stays put.
 * A section counts as its header only, so a tall one shows where it goes as soon as it moves.
 */
function findTarget(
  root: HTMLElement,
  source: HTMLElement,
  item: SortItem,
  at: Point,
): DropTarget | null {
  const own = (item.kind === "section" && source.querySelector(".section-head")) || source;
  if (holds(own, at) || all(root, "[data-sort-none]").some((el) => holds(el, at))) return null;
  // The column under the pointer first, then the closest place in it.
  const slots = SLOTS[item.kind](root);
  const nearest = Math.min(...slots.map((s) => beside(s.box, at.x)));
  let best: Slot | null = null;
  for (const slot of slots) {
    if (beside(slot.box, at.x) > nearest) continue;
    if (!best || Math.abs(slot.y - at.y) < Math.abs(best.y - at.y)) best = slot;
  }
  if (!best) return null;
  return {
    parentId: best.parentId,
    beforeId: best.beforeId,
    line: { left: best.box.left, top: best.y, width: best.box.width },
  };
}

/** Pixels to scroll this frame when the pointer is near the top or bottom of the screen. */
export function edgeScroll(y: number, height: number, edge = 90, max = 16): number {
  if (y < edge) return -Math.ceil(((edge - y) / edge) * max);
  if (y > height - edge) return Math.ceil(((y - (height - edge)) / edge) * max);
  return 0;
}

const stopTap = (e: TouchEvent) => e.preventDefault();

/**
 * Lifting the finger sends pointerup, then touchend, then a click. The menu opens on pointerup,
 * so that click would land on the menu's backdrop and close it again. Cancelling the touchend
 * cancels the click.
 */
const noTap = {
  arm: (e: PointerEvent) =>
    e.pointerType === "touch" &&
    document.addEventListener("touchend", stopTap, { passive: false, once: true }),
  disarm: () => document.removeEventListener("touchend", stopTap),
};

const SLOP_PX = 8;

interface Options {
  /** Held and released without moving, or a right-click. */
  onMenu: (item: SortItem) => void;
  /** Leave out for things that have a menu but cannot be moved. */
  onDrop?: (item: SortItem, target: DropTarget) => void;
}

type Phase = "waiting" | "lifted" | "dragging";

/**
 * Put `ref` on the element that holds the list. Rows call `press(item)` for their pointer
 * handlers; a ⋮⋮ handle calls `grab(item)`, which drags without holding first.
 */
export function useSortable(options: Options) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef(options);
  latest.current = options;
  const swallowClick = useRef(false);
  const cancel = useRef<(() => void) | null>(null);

  useEffect(() => () => cancel.current?.(), []);

  function begin(e: PointerEvent, item: SortItem, immediate: boolean) {
    // A second finger, on this list or another, must not disturb a drag.
    if (e.button !== 0 || !e.isPrimary || cancel.current) return;
    const root = ref.current;
    const source = (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-sort-source]");
    if (!source || (!root && latest.current.onDrop)) return;
    const target = () =>
      root && latest.current.onDrop ? findTarget(root, source, item, pointer) : null;
    const start = { x: e.clientX, y: e.clientY };
    const id = e.pointerId;
    let phase: Phase = immediate ? "lifted" : "waiting";
    let pointer: Point = start;
    let columns = false;
    let copy: HTMLElement | null = null;
    let frame = 0;
    swallowClick.current = false;

    const lift = () => {
      phase = "lifted";
      swallowClick.current = true;
      source.classList.add("is-lifted");
      noTap.arm(e);
      if (settings.value.haptics) navigator.vibrate?.(15);
    };
    const timer = immediate ? 0 : window.setTimeout(lift, settings.value.holdMs);

    const startDrag = () => {
      noTap.arm(e);
      phase = "dragging";
      swallowClick.current = true;
      window.getSelection()?.removeAllRanges();
      const box = source.getBoundingClientRect();
      const lefts = SLOTS[item.kind](root ?? source).map((s) => Math.round(s.box.left));
      columns = new Set(lefts).size > 1;
      copy = source.cloneNode(true) as HTMLElement;
      copy.classList.add("drag-copy");
      copy.setAttribute("aria-hidden", "true");
      copy.inert = true;
      Object.assign(copy.style, {
        left: `${box.left}px`,
        top: `${box.top}px`,
        width: `${box.width}px`,
      });
      document.body.append(copy);
      document.documentElement.classList.add("is-sorting");
      dragging.value = { item, target: null };
      frame = requestAnimationFrame(() => {
        // Places to drop may have appeared above: keep the row under the finger.
        const shift = () => source.getBoundingClientRect().top - box.top;
        window.scrollBy(0, shift());
        if (shift() > 1) {
          // Too short to scroll that far: make room until the row is let go.
          document.body.style.paddingBottom = `${window.innerHeight}px`;
          window.scrollBy(0, shift());
        }
        tick();
      });
    };

    const tick = () => {
      const by = edgeScroll(pointer.y, window.innerHeight);
      if (by) window.scrollBy(0, by);
      if (copy)
        copy.style.transform = `translate(${columns ? pointer.x - start.x : 0}px, ${pointer.y - start.y}px)`;
      dragging.value = { item, target: target() };
      frame = requestAnimationFrame(tick);
    };

    const finish = (outcome: "release" | "cancel") => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      copy?.remove();
      source.classList.remove("is-lifted");
      document.documentElement.classList.remove("is-sorting");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("keydown", key, true);
      document.removeEventListener("touchmove", hold);
      cancel.current = null;
      if (outcome === "cancel") noTap.disarm();
      const to = phase === "dragging" ? target() : null;
      document.body.style.paddingBottom = "";
      dragging.value = null;
      if (outcome === "cancel") return;
      if (to) latest.current.onDrop?.(item, to);
      else if (phase === "lifted" && !immediate) latest.current.onMenu(item);
    };

    const move = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      pointer = { x: m.clientX, y: m.clientY };
      if (phase === "dragging") return;
      const moved = Math.hypot(m.clientX - start.x, m.clientY - start.y) > SLOP_PX;
      if (!moved) return;
      if (phase === "lifted") {
        if (latest.current.onDrop && !item.fixed) startDrag();
      } else {
        // Moving before the hold is over is a scroll or a swipe, not a tap.
        swallowClick.current = true;
        finish("cancel");
      }
    };
    const up = (u: PointerEvent) => {
      if (u.pointerId === id) finish("release");
    };
    const stop = (c: PointerEvent) => {
      if (c.pointerId !== id) return;
      swallowClick.current = true;
      finish("cancel");
    };
    const key = (k: KeyboardEvent) => {
      if (k.key !== "Escape") return;
      k.preventDefault();
      k.stopPropagation();
      finish("cancel");
    };
    // Once lifted, the finger drags the row and must not scroll the page.
    const hold = (t: TouchEvent) => {
      if (phase !== "waiting") t.preventDefault();
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("keydown", key, true);
    document.addEventListener("touchmove", hold, { passive: false });
    cancel.current = () => finish("cancel");
  }

  const menuOnRightClick = (item: SortItem) => (e: Event) => {
    e.preventDefault();
    // Android fires this at the end of a hold; the hold itself already opens the menu.
    if ((e as PointerEvent).pointerType === "touch") return;
    cancel.current?.();
    latest.current.onMenu(item);
  };

  return {
    ref,
    press: (item: SortItem, onTap: () => void) => ({
      onPointerDown: (e: PointerEvent) => begin(e, item, false),
      onContextMenu: menuOnRightClick(item),
      onClick: (e: MouseEvent) => {
        // detail 0 is the keyboard or a screen reader: always a real activation.
        if (swallowClick.current && e.detail !== 0) {
          swallowClick.current = false;
          e.preventDefault();
          return;
        }
        onTap();
      },
    }),
    grab: (item: SortItem) => ({
      onPointerDown: (e: PointerEvent) => {
        e.preventDefault();
        begin(e, item, true);
      },
    }),
  };
}

export type Sortable = ReturnType<typeof useSortable>;
