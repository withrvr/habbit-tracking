import { installed, installPrompt } from "./pwa";

declare global {
  interface Navigator {
    /** Web Install API: Chrome and Edge on a computer, from version 158. */
    install?(): Promise<unknown>;
  }
}

/**
 * Opens the install window of the browser. False when this browser has none for a page to open, or
 * it failed: then only its menu can do it.
 */
export async function install(): Promise<boolean> {
  const offer = installPrompt.value;
  // An offer works once. After "no" the browser makes a new one when it wants to.
  installPrompt.value = null;
  try {
    if (offer) {
      await offer.prompt();
      return true;
    }
    if (!navigator.install) return false;
    await navigator.install();
    installed.value = true;
    return true;
  } catch (err) {
    // Closing the window is an answer too.
    return err instanceof DOMException && err.name === "AbortError";
  }
}
