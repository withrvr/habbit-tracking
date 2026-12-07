import { describe, expect, it } from "vitest";
import { parseRoute } from "./router";

describe("parseRoute", () => {
  it("reads every route and falls back to today", () => {
    expect(parseRoute("")).toEqual({ name: "day", date: null });
    expect(parseRoute("#/today")).toEqual({ name: "day", date: null });
    expect(parseRoute("#/day/2026-12-07")).toEqual({ name: "day", date: "2026-12-07" });
    expect(parseRoute("#/day/2026-02-30")).toEqual({ name: "day", date: null });
    expect(parseRoute("#/menu")).toEqual({ name: "menu" });
    expect(parseRoute("#/templates")).toEqual({ name: "templates" });
    expect(parseRoute("#/new")).toEqual({ name: "new" });
    expect(parseRoute("#/nonsense")).toEqual({ name: "day", date: null });
  });
});
