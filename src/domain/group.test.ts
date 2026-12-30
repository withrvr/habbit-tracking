import { expect, test } from "vitest";
import { groupBy } from "./group";

test("groups keep the order of the list, and of the first item of each", () => {
  const groups = groupBy([3, 1, 4, 1, 5], (n) => (n % 2 ? "odd" : "even"));
  expect([...groups]).toEqual([
    ["odd", [3, 1, 1, 5]],
    ["even", [4]],
  ]);
});
