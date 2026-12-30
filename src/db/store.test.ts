import "fake-indexeddb/auto";
import { openDB } from "idb";
import { describe, expect, it } from "vitest";
import { newHabit, newPage, newSection } from "../domain/factory";
import type { Entry } from "../domain/types";
import { type Op, openStore } from "./store";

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
      { type: "settings", patch: { theme: "dark" } },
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
    expect(snap.settings).toEqual({});
    store.close();
  });

  it("clears everything but what the app remembers about itself", async () => {
    const store = await openStore("test-clear");
    const page = newPage({ name: "Daily", emoji: "", color: "green", order: 0 }, NOW);
    await store.apply([
      { type: "put", store: "pages", value: page },
      { type: "settings", patch: { theme: "dark" } },
      { type: "meta", patch: { persistAsked: true } },
    ]);
    const next = { ...page, id: "next" };
    await store.apply([
      { type: "clear" },
      { type: "settings", patch: { holdMs: 300 } },
      { type: "put", store: "pages", value: next },
    ]);
    expect(await store.load()).toMatchObject({
      pages: [next],
      settings: { holdMs: 300 },
      meta: { persistAsked: true },
    });
    expect((await store.load()).settings).not.toHaveProperty("theme");
    store.close();
  });

  it("keeps everything when one write of an action is refused", async () => {
    const store = await openStore("test-refused");
    const page = newPage({ name: "Daily", emoji: "", color: "green", order: 0 }, NOW);
    await store.apply([{ type: "put", store: "pages", value: page }]);
    const bad = { ...page, id: null as unknown as string };
    await expect(
      store.apply([{ type: "clear" }, { type: "put", store: "pages", value: bad }]),
    ).rejects.toThrow();
    expect((await store.load()).pages).toEqual([page]);
    store.close();
  });

  it("merges meta changes from two tabs instead of overwriting with stale memory", async () => {
    const a = await openStore("test-two-tabs");
    const b = await openStore("test-two-tabs");
    await a.apply([{ type: "meta", patch: { lastBackupAt: NOW, persistAsked: true } }]);
    // Tab A turns the backup time off; tab B, which has not reloaded, saves something else.
    await a.apply([{ type: "meta", patch: { lastBackupAt: undefined } }]);
    await b.apply([{ type: "meta", patch: { backupNudgeDismissedAt: NOW } }]);
    expect((await a.load()).meta).toEqual({ persistAsked: true, backupNudgeDismissedAt: NOW });
    a.close();
    b.close();
  });

  it("adds up two ticks that did not know of each other", async () => {
    const a = await openStore("test-same-moment");
    const b = await openStore("test-same-moment");
    const tick = (count: number, updatedAt: string): Entry => ({
      habitId: "pill",
      date: "2026-12-07",
      count,
      skipped: false,
      doneAt: Array.from({ length: count }, () => updatedAt),
      updatedAt,
    });
    const from = (seen: Entry | undefined, by: string): Op => ({
      type: "put",
      store: "entries",
      value: tick((seen?.count ?? 0) + 1, by),
      over: { seen, join: (theirs) => tick(theirs.count + 1, by) },
    });
    const count = async () => (await a.load()).entries.map((e) => e.count);

    // Each counts on from what it knows: nothing to join.
    expect(await a.apply([from(undefined, "1")])).toEqual([]);
    expect(await b.apply([from(tick(1, "1"), "2")])).toEqual([]);
    expect(await count()).toEqual([2]);
    // Both saw two doses. Neither may be lost, in whatever order they are saved.
    const results = await Promise.all([
      a.apply([from(tick(2, "2"), "3a")]),
      b.apply([from(tick(2, "2"), "3b")]),
    ]);
    expect(await count()).toEqual([4]);
    expect(results.flat()).toEqual((await a.load()).entries);
    // Three at once, too.
    await Promise.all(["4a", "4b", "4c"].map((by) => a.apply([from(tick(4, "3b"), by)])));
    expect(await count()).toEqual([7]);
    a.close();
    b.close();
  });

  it("gives every tab the same install id, whoever asks first", async () => {
    const a = await openStore("test-install-id");
    const b = await openStore("test-install-id");
    const [first, second] = await Promise.all([a.installId(), b.installId()]);
    expect(first).toMatch(/^[0-9a-f]{8}$/);
    expect(second).toBe(first);
    expect(await b.installId()).toBe(first);
    a.close();
    b.close();
  });

  it("upgrades a 0.2.0 database and keeps everything in it", async () => {
    const name = "test-upgrade";
    const old = await openDB(name, 1, {
      upgrade(db) {
        for (const store of ["pages", "sections", "habits", "notes"])
          db.createObjectStore(store, { keyPath: "id" });
        db.createObjectStore("entries", { keyPath: ["habitId", "date"] });
        db.createObjectStore("kv");
      },
    });
    const page = newPage({ name: "Daily", emoji: "📄", color: "green", order: 0 }, NOW);
    await old.put("pages", page);
    await old.put("kv", { theme: "dark" }, "settings");
    await old.put("kv", { persistAsked: true, backupInstallId: "0123abcd" }, "meta");
    old.close();
    const store = await openStore(name);
    expect(await store.load()).toMatchObject({
      pages: [page],
      todos: [],
      settings: { theme: "dark" },
      meta: { persistAsked: true, backupInstallId: "0123abcd" },
    });
    expect(await store.installId()).toBe("0123abcd");
    store.close();
  });

  it("turns the accent of 0.10.0 into the colour of both themes", async () => {
    const name = "test-colours";
    const old = await openDB(name, 2, { upgrade: (db) => void db.createObjectStore("kv") });
    await old.put("kv", "teal", "settings.accent");
    await old.put("kv", "simple", "settings.look");
    await old.put("kv", "dark", "settings.theme");
    old.close();
    const store = await openStore(name);
    store.close();
    const now = await openDB(name);
    expect(await now.getAllKeys("kv")).toEqual([
      "settings.darkAccent",
      "settings.lightAccent",
      "settings.theme",
    ]);
    expect(await now.get("kv", "settings.lightAccent")).toBe("#0f766e");
    now.close();
  });
});
