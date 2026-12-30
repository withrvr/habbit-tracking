import { expect, test } from "@playwright/test";
import { openDemo } from "./helpers.ts";

test("notes belong to a day, a week or a month, and save by themselves", async ({ page }) => {
  await openDemo(page);
  const card = page.getByRole("region", { name: "Notes for this day" });
  await expect(card).toContainText("Slept late");
  await card.getByRole("button", { name: "Note", exact: true }).click();
  await page.getByRole("textbox", { name: "Note" }).fill("आज अच्छा दिन था 🙂\nसुबह दौड़ लगाई");
  // Closing is saving: there is no way to lose the text.
  await page.keyboard.press("Escape");
  await expect(card).toContainText("आज अच्छा दिन था");
  await page.reload();
  await expect(card).toContainText("सुबह दौड़ लगाई");

  await page.goto("./#/week/2026-W50");
  await expect(page.getByRole("region", { name: "Notes for this week" })).toContainText("gym days");
  await page.goto("./#/month/2026-12");
  await expect(page.getByRole("region", { name: "Notes for this month" })).toContainText(
    "sleep by",
  );
});

test("a note being written survives the app going to the background", async ({ page }) => {
  await openDemo(page);
  const card = page.getByRole("region", { name: "Notes for this day" });
  await card.getByRole("button", { name: "Note", exact: true }).click();
  await page.getByRole("textbox", { name: "Note" }).fill("Half a thought");
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.reload();
  await expect(card).toContainText("Half a thought");
});

test("the Notes tab searches, filters and deletes with Undo", async ({ page }) => {
  await openDemo(page);
  await page.getByRole("link", { name: "Notes" }).click();
  const notes = page.locator(".note");
  await expect(notes).toHaveCount(3);
  await page.getByLabel("Search notes").fill("SLEEP month");
  await expect(notes).toHaveCount(1);
  await page.getByLabel("Search notes").fill("");
  await page.getByRole("button", { name: "Weeks" }).click();
  await expect(notes).toHaveCount(1);
  await notes.click();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(notes).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(notes).toHaveCount(1);
  await page.getByRole("link", { name: "7 – 13 Dec 2026" }).click();
  await expect(page).toHaveURL(/#\/week\/2026-W50$/);
});

test("one-day to-dos: add, tick, move, delete, and never part of the score", async ({ page }) => {
  await openDemo(page);
  const card = page.getByRole("region", { name: "To-dos" });
  const summary = page.getByRole("region", { name: "Progress" });
  await expect(summary).toContainText("0 of 9 done");
  await expect(summary).toContainText("1 to-do left");
  const input = card.getByLabel("Add a to-do for this day");
  // Typed without a pause: nothing may get lost while the first one is being saved.
  await input.focus();
  await page.keyboard.type("Buy milk\nWater the plants\n");
  await expect(summary).toContainText("3 to-dos left");
  await card.getByRole("button", { name: "Buy milk", exact: true }).click();
  await expect(summary).toContainText("2 to-dos left");
  await expect(summary).toContainText("0 of 9 done");

  // Also with a finger: a to-do has no other way to its menu.
  await card.getByRole("button", { name: "More for Water the plants" }).click();
  await page.getByRole("button", { name: "Tomorrow" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(card).not.toContainText("Water the plants");
  await page.getByRole("button", { name: "Next day" }).click();
  await expect(card).toContainText("Water the plants");
  await card.getByRole("button", { name: "More for Water the plants" }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(card).not.toContainText("Water the plants");
  await page.getByRole("button", { name: "Undo" }).click();
  await page.reload();
  await expect(card).toContainText("Water the plants");
});

test("half a to-do stays with the day it was typed on", async ({ page }) => {
  await openDemo(page);
  const input = page.getByLabel("Add a to-do for this day");
  await input.fill("Buy milk");
  await page
    .getByRole("link", { name: "Next day" })
    .or(page.getByRole("button", { name: "Next day" }))
    .click();
  await expect(input).toHaveValue("");
  await page.goBack();
  await expect(input).toHaveValue("Buy milk");
});

test("open to-dos of earlier days can come along to today, or stay", async ({ page }) => {
  await openDemo(page, (data) => {
    for (const t of data.todos) Object.assign(t, { date: "2026-12-08", done: false });
  });
  const card = page.getByRole("region", { name: "To-dos" });
  await expect(card).toContainText("2 to-dos are still open from before.");
  await card.getByRole("button", { name: "Move to today" }).click();
  await expect(card).toContainText("Call the dentist");
  await expect(card).not.toContainText("from before");
  await page.getByRole("button", { name: "Undo" }).click();
  await card.getByRole("button", { name: "Leave" }).click();
  await expect(card).not.toContainText("from before");
  await page.reload();
  await expect(page.getByLabel("Add a to-do for this day")).toBeVisible();
  await expect(card).not.toContainText("from before");
});
