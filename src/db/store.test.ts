import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { newHabit, newPage, newSection } from "../domain/factory";
import { openStore } from "./store";

const NOW = "2026-12-07T06:00:00.000Z";

describe("IndexedDB store", () => {
  it("writes one action in one transaction and loads it back", async () => {
    const store = await openStore("test-roundtrip");
    const page = newPage({ name: "Daily", emoji: "📄", color: "green", order: 0 }, NOW);
    const section = newSection({ pageId: page.id, name: "General", emoji: "", order: 0 }, NOW);
    const habit = newHabit(
      {
        pageId: page.id,
        sectionId: section.id,
        name: "Walk",
        emoji: "🚶",
        color: "green",
        order: 0,
        startDate: "2026-12-07",
      },
      NOW,
    );
    await store.apply([
      { type: "put", store: "pages", value: page },
      { type: "put", store: "sections", value: section },
      { type: "put", store: "habits", value: habit },
      {
        type: "put",
        store: "entries",
        value: {
          habitId: habit.id,
          date: "2026-12-07",
          count: 1,
          skipped: false,
          doneAt: [NOW],
          updatedAt: NOW,
        },
      },
      { type: "settings", value: { theme: "dark" } },
    ]);
    const snap = await store.load();
    expect(snap.pages).toEqual([page]);
    expect(snap.sections).toEqual([section]);
    expect(snap.habits).toEqual([habit]);
    expect(snap.entries).toHaveLength(1);
    expect(snap.settings).toEqual({ theme: "dark" });

    await store.apply([{ type: "delete", store: "entries", key: [habit.id, "2026-12-07"] }]);
    expect((await store.load()).entries).toHaveLength(0);
    store.close();
  });

  it("starts empty: no default habits", async () => {
    const store = await openStore("test-empty");
    const snap = await store.load();
    expect(snap.pages).toEqual([]);
    expect(snap.habits).toEqual([]);
    expect(snap.settings).toBeUndefined();
    store.close();
  });
});
