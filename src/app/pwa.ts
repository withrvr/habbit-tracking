import { signal } from "@preact/signals";
import { showToast } from "../ui/toast";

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

  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  // The first install calls clients.claim(), which fires controllerchange.
  // Reload only when a newer worker replaces one that already controlled the page.
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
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
