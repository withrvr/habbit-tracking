import { expect, test } from "vitest";
import { edgeScroll } from "./sortable";

test("scrolls faster the closer the pointer is to an edge, and not in the middle", () => {
  expect(edgeScroll(400, 800)).toBe(0);
  expect(edgeScroll(80, 800)).toBeLessThan(0);
  expect(edgeScroll(5, 800)).toBeLessThan(edgeScroll(80, 800));
  expect(edgeScroll(790, 800)).toBeGreaterThan(edgeScroll(715, 800));
});
