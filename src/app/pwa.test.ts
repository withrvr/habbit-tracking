import { describe, expect, it } from "vitest";
import { controllerChange } from "./pwa";

describe("controllerChange", () => {
  it("ignores the first claim of a page that started uncontrolled", () => {
    expect(controllerChange(false, false)).toEqual({
      controlled: true,
      reloading: false,
      reload: false,
    });
  });

  it("reloads when a newer worker takes over a page that was already controlled", () => {
    expect(controllerChange(true, false)).toEqual({
      controlled: true,
      reloading: true,
      reload: true,
    });
  });

  it("does not reload twice for the same takeover", () => {
    expect(controllerChange(true, true)).toEqual({
      controlled: true,
      reloading: true,
      reload: false,
    });
  });
});
