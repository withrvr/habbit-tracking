import { describe, expect, it } from "vitest";
import { parseRoute } from "./router";

describe("parseRoute", () => {
  it("reads every route and falls back to today", () => {
    expect(parseRoute("")).toEqual({ name: "day", date: null });
    expect(parseRoute("#/today")).toEqual({ name: "day", date: null });
    expect(parseRoute("#/day/2026-12-07")).toEqual({ name: "day", date: "2026-12-07" });
    expect(parseRoute("#/day/2026-02-30")).toEqual({ name: "day", date: null });
    expect(parseRoute("#/day/9999-12-31")).toEqual({ name: "day", date: null });
    expect(parseRoute("#/week/9999-W52")).toMatchObject({ scope: "week", key: null });
    expect(parseRoute("#/report/morning/1000-01-01")).toMatchObject({ date: null });
    expect(parseRoute("#/week")).toEqual({ name: "grid", scope: "week", key: null });
    expect(parseRoute("#/week/2026-W49")).toMatchObject({ scope: "week", key: "2026-W49" });
    expect(parseRoute("#/week/2026-W99")).toMatchObject({ scope: "week", key: null });
    expect(parseRoute("#/month/2026-12")).toMatchObject({ scope: "month", key: "2026-12" });
    expect(parseRoute("#/notes")).toEqual({ name: "notes", search: false });
    expect(parseRoute("#/menu")).toEqual({ name: "menu" });
    expect(parseRoute("#/templates")).toEqual({ name: "templates" });
    expect(parseRoute("#/new")).toEqual({ name: "new", what: "habit" });
    expect(parseRoute("#/new/note")).toEqual({ name: "new", what: "note" });
    expect(parseRoute("#/nonsense")).toEqual({ name: "day", date: null });
  });
});
