import { signal } from "@preact/signals";
import { sheet } from "../state/sheet";
import { showToast } from "../ui/toast";
import { go } from "./router";

declare global {
  interface Window {
    launchQueue?: { setConsumer(consumer: (launch: { targetURL?: string }) => void): void };
  }
}

const START = "#/today";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Set when the browser offers to install the app (Chrome, Edge on Android and Windows). */
export const installPrompt = signal<BeforeInstallPromptEvent | null>(null);
export const installed = signal(
  typeof matchMedia !== "undefined" && matchMedia("(display-mode: standalone)").matches,
);

export async function install(): Promise<void> {
  const e = installPrompt.value;
  if (!e) return;
  await e.prompt();
  const { outcome } = await e.userChoice;
  if (outcome === "accepted") installPrompt.value = null;
}

/**
 * The first `controllerchange` on a page that started uncontrolled is `clients.claim()`.
 * A later change means a newer worker took over, so that page should reload.
 */
export function controllerChange(
  controlled: boolean,
  reloading: boolean,
): { controlled: boolean; reloading: boolean; reload: boolean } {
  if (!controlled) return { controlled: true, reloading: false, reload: false };
  if (reloading) return { controlled: true, reloading: true, reload: false };
  return { controlled: true, reloading: true, reload: true };
}

/** Register the service worker (production only) and offer updates without surprise reloads. */
export function setupPwa(): void {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installPrompt.value = e as BeforeInstallPromptEvent;
  });
  window.addEventListener("appinstalled", () => {
    installPrompt.value = null;
    installed.value = true;
  });
  // Launching the app again brings this window to the front as it was (`launch_handler`), with
  // whatever is being typed. A shortcut on its icon names a screen to go to.
  window.launchQueue?.setConsumer(({ targetURL }) => {
    // The launch that opened this page is in its address already.
    if (document.readyState !== "complete" || !targetURL) return;
    const { hash } = new URL(targetURL);
    // A habit that is half typed is what "New habit" asks for.
    if (hash === "#/new" && sheet.value?.kind === "new-habit") return;
    if (hash && hash !== START && hash !== location.hash) go(hash);
  });

  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  let controlled = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    const next = controllerChange(controlled, reloading);
    controlled = next.controlled;
    reloading = next.reloading;
    if (next.reload) location.reload();
  });
  void navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
    .then((reg) => {
      const offer = (worker: ServiceWorker) =>
        showToast(
          {
            text: "A new version is ready.",
            action: { label: "Reload", run: () => worker.postMessage("skip-waiting") },
          },
          60_000,
        );
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const worker = reg.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "installed" && navigator.serviceWorker.controller) offer(worker);
        });
      });
      // Check for a new version whenever the app comes back to the foreground.
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") void reg.update();
      });
    })
    .catch((err) => console.warn("Service worker not registered", err));
}
