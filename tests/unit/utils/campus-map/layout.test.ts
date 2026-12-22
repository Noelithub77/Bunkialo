import { expect, test } from "vitest";
import { chipCenter, placeTags, STACK_WIDTH, tagBox, type PlacedTag } from "@/utils/campus-map/layout";

const box = (tag: PlacedTag | null) => {
  if (!tag) throw new Error("tag missing");
  const middle = tag.at[0] + tag.center;
  const bottom = tag.at[1] - 7 - tag.lift;
  return { left: middle - tag.width / 2, right: middle + tag.width / 2, top: bottom - 20, bottom };
};

test("a long name beside the edge stays inside the drawing", () => {
  const { start, end } = placeTags(
    { name: "Dr. Sasikumaran Sreedharan", at: [6, 80] }, { name: "Dr. Balasubramanian P", at: [352, 300] }, 1, STACK_WIDTH,
  );
  expect(box(start).left).toBeGreaterThanOrEqual(0);
  expect(box(end).right).toBeLessThanOrEqual(STACK_WIDTH);
});

test("names of neighbouring rooms do not cover each other", () => {
  const { start, end } = placeTags(
    { name: "Your classroom", at: [180, 100] }, { name: "Dr. Balasubramanian P", at: [200, 104] }, 1, STACK_WIDTH,
  );
  expect(box(start).bottom).toBeLessThanOrEqual(box(end).top);
});

test("a lift chip moves along its line to clear a name on it", () => {
  const { start } = placeTags({ name: "Your classroom", at: [100, 160] }, null, 1, STACK_WIDTH);
  if (!start) throw new Error("tag missing");
  const [, y] = chipCenter([100, 90], [100, 210], false, 56, [tagBox(start)]);
  expect(y - 12 >= 160 || y + 12 <= box(start).top).toBe(true);
});
