import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { install } from "./install";
import { installed, installPrompt } from "./pwa";

type Offer = NonNullable<typeof installPrompt.value>;
const offer = (prompt: () => Promise<void>) => ({ prompt }) as unknown as Offer;
const browser = (own?: () => Promise<unknown>) => vi.stubGlobal("navigator", { install: own });

beforeEach(() => {
  installPrompt.value = null;
  installed.value = false;
  browser();
});
afterEach(() => vi.unstubAllGlobals());

describe("install", () => {
  it("opens the window the browser offered, and only once", async () => {
    const prompt = vi.fn(async () => undefined);
    installPrompt.value = offer(prompt);
    expect(await install()).toBe(true);
    // A second press must not reuse it: the browser refuses that.
    expect(await install()).toBe(false);
    expect(prompt).toHaveBeenCalledTimes(1);
  });

  it("asks the browser itself when it offered nothing yet", async () => {
    browser(async () => ({}));
    expect(await install()).toBe(true);
    expect(installed.value).toBe(true);
  });

  it("takes closing the window as an answer", async () => {
    browser(() => Promise.reject(new DOMException("closed", "AbortError")));
    expect(await install()).toBe(true);
    expect(installed.value).toBe(false);
  });

  it("leaves it to the browser's menu when the window cannot open", async () => {
    expect(await install()).toBe(false);
    browser(() => Promise.reject(new DOMException("no id", "DataError")));
    expect(await install()).toBe(false);
    installPrompt.value = offer(() =>
      Promise.reject(new DOMException("used", "InvalidStateError")),
    );
    expect(await install()).toBe(false);
  });
});
