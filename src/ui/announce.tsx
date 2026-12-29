import { signal } from "@preact/signals";

const message = signal("");

/** Tell screen readers about a change that has no other text, such as a keyboard move. */
export function announce(text: string): void {
  message.value = text;
}

export const Announcer = () => (
  <div class="visually-hidden" role="status" aria-live="polite">
    {message.value}
  </div>
);
