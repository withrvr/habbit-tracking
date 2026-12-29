import { expect, it } from "vitest";
import { levelOf } from "./Heatmap";
import { niceMax, spreadLabels } from "./plot";

it("the axis ends at a round number with whole steps", () => {
  expect([0, 3, 9, 27, 41, 180, 999].map(niceMax)).toEqual([4, 4, 10, 40, 80, 200, 1000]);
});

it("labels are spread evenly and end at the last one", () => {
  expect(spreadLabels(7, 9)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  expect(spreadLabels(30, 5)).toEqual([5, 11, 17, 23, 29]);
  expect(spreadLabels(0, 5)).toEqual([]);
});

it("only a full day has the darkest square", () => {
  expect([null, 0, 1, 49, 50, 80, 99, 100].map(levelOf)).toEqual([null, 0, 1, 1, 2, 3, 3, 4]);
});
