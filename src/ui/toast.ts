import { signal } from "@preact/signals";

export interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
  kind?: "info" | "error";
}

export const toasts = signal<Toast[]>([]);
let next = 1;

/** Show a short message; errors stay longer. Returns a function that hides it. */
export function showToast(t: Omit<Toast, "id">, ms = t.kind === "error" ? 8000 : 5000): () => void {
  const id = next++;
  toasts.value = [...toasts.value.filter((x) => x.text !== t.text), { ...t, id }];
  const hide = () => {
    toasts.value = toasts.value.filter((x) => x.id !== id);
  };
  setTimeout(hide, ms);
  return hide;
}
