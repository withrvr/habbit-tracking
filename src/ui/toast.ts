import { signal } from "@preact/signals";

export interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
  kind?: "info" | "error" | "party";
}

export const toasts = signal<Toast[]>([]);

/** Sheets on screen. Nothing outside a sheet can be seen or pressed, so messages show in it. */
export const openSheets = signal(0);
let next = 1;

/** Show a short message; errors stay longer. Returns a function that hides it. */
export function showToast(t: Omit<Toast, "id">, ms = t.kind === "error" ? 8000 : 5000): () => void {
  const id = next++;
  // A repeated message replaces itself, but never one whose Undo could still be wanted.
  // Of the celebrations only the newest stays: ticking ten habits must not cover the list.
  const others = toasts.value.filter((x) =>
    t.kind === "party" ? x.kind !== "party" : x.action || x.text !== t.text,
  );
  toasts.value = [...others, { ...t, id }];
  const hide = () => {
    toasts.value = toasts.value.filter((x) => x.id !== id);
  };
  setTimeout(hide, ms);
  return hide;
}
