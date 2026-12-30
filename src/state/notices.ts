import { computed, signal } from "@preact/signals";
import { addDays } from "../domain/dates";
import { meta, today } from "./app";

/** Reminders that came while nobody could see them, for the card in Today. Not from long ago. */
export const missed = computed(() =>
  (meta.value.missed ?? []).filter((n) => n.date >= addDays(today.value, -1)),
);

export type Permission = NotificationPermission | "unsupported";

const canNotify = () =>
  typeof Notification !== "undefined" &&
  typeof navigator !== "undefined" &&
  "serviceWorker" in navigator;

/** Whether this browser lets the app show notifications. */
export const permission = signal<Permission>(canNotify() ? Notification.permission : "unsupported");

/** It can be changed in the browser's own settings while the app is open. */
export const refreshPermission = () => {
  if (canNotify()) permission.value = Notification.permission;
};

/** Ask once, right after a reminder was switched on. The browser remembers a no. */
export async function askPermission(): Promise<void> {
  if (permission.value === "default") permission.value = await Notification.requestPermission();
}
