import { describe, expect, it } from "vitest";
import { autoBackupFileName, autoBackupsToPrune } from "./backup";

describe("automatic backup files", () => {
  it("names one file per day", () => {
    expect(autoBackupFileName("2026-12-07")).toBe("habits-auto-backup-2026-12-07.json");
  });

  it("keeps the newest days and ignores other files", () => {
    const names = [
      "habits-auto-backup-2026-12-05.json",
      "notes.txt",
      "habits-auto-backup-2026-12-07.json",
      "habits-backup-2026-01-01.json",
      "habits-auto-backup-2026-12-06.json",
    ];
    expect(autoBackupsToPrune(names, 2)).toEqual(["habits-auto-backup-2026-12-05.json"]);
    expect(autoBackupsToPrune(names, 5)).toEqual([]);
  });
});
