import { describe, expect, it } from "vitest";
import { autoBackupFileName, autoBackupsToPrune } from "./backup";

describe("automatic backup files", () => {
  it("names one file per day and install", () => {
    expect(autoBackupFileName("2026-12-07", "a1b2c3d4")).toBe(
      "habits-auto-backup-2026-12-07-a1b2c3d4.json",
    );
  });

  it("keeps this install's newest days and ignores every other file", () => {
    const names = [
      autoBackupFileName("2026-12-05", "a1b2c3d4"),
      "notes.txt",
      autoBackupFileName("2026-12-07", "a1b2c3d4"),
      autoBackupFileName("2026-11-01", "ffff0000"), // another browser, same folder
      "habits-auto-backup-2026-11-02.json", // written by 0.1.0
      "habits-backup-2026-01-01.json", // saved by hand
      autoBackupFileName("2026-12-06", "a1b2c3d4"),
    ];
    expect(autoBackupsToPrune(names, "a1b2c3d4", 2)).toEqual([
      "habits-auto-backup-2026-12-05-a1b2c3d4.json",
    ]);
    expect(autoBackupsToPrune(names, "a1b2c3d4", 5)).toEqual([]);
  });
});
