import { expect, it } from "vitest";
import { halfAt } from "./TwoColumns";

it("cuts a list where both columns are closest in length", () => {
  expect(halfAt([3, 3, 3, 3])).toBe(2);
  expect(halfAt([10, 1, 1, 1])).toBe(1);
  expect(halfAt([1, 1, 1, 10])).toBe(3);
  expect(halfAt([4.5, 3.5, 2.5, 3.5, 2.5])).toBe(2);
});

it("leaves one thing, or nothing, in one column", () => {
  expect(halfAt([5])).toBe(1);
  // The first takes no room: it must not get a column of its own.
  expect(halfAt([0, 5])).toBe(2);
  expect(halfAt([0, 5, 0, 5])).toBe(2);
  expect(halfAt([])).toBe(0);
});
