import { expect, test } from "vitest";
import fs from "node:fs";
import vm from "node:vm";
import { stripTypeScriptTypes } from "node:module";

const source = stripTypeScriptTypes(fs.readFileSync("src/hooks/use-row-swipe.ts", "utf8")
  .replace(/^import[^\n]*;\n/gm, "").replace("export function", "function"));

function row(overrides = {}) {
  const events = [];
  const pan = {
    activeOffsetX() { return this; },
    failOffsetY() { return this; },
    onUpdate(callback) { this.move = (translationX) => callback({ translationX }); return this; },
    onEnd(callback) { this.end = (translationX, completed = true) => callback({ translationX }, completed); return this; },
  };
  const create = vm.runInNewContext(source + "\nuseRowSwipe", {
    Gesture: { Pan: () => pan },
    useSharedValue: (value) => ({ value }),
    withSpring: (value) => value,
    ReduceMotion: { System: "system" },
    runOnJS: (callback) => callback,
    haptic: () => events.push("cue"),
  });
  const { translateX } = create({
    width: 80, threshold: 80,
    onLeft: () => events.push("left"), onRight: () => events.push("right"),
    ...overrides,
  });
  return { ...pan, events, translateX };
}

test("jitter around the action threshold gives one cue and pulling back cancels the action", () => {
  const r = row();
  r.move(-81);
  expect(r.events).toEqual(["cue"]);
  r.move(-79);
  r.move(-82);
  r.end(-60);
  expect(r.events).toEqual(["cue"]);
});

test("Android cancellation beyond the threshold resets the row without applying the action", () => {
  const r = row();
  r.move(90);
  r.end(90, false);
  expect(r.translateX.value).toBe(0);
  expect(r.events).toEqual(["cue"]);
  r.end(90);
  expect(r.events).toEqual(["cue", "cue", "right"]);
});

test("a disabled read action and an attendance action with its own confirmation stay quiet", () => {
  const read = row({ onRight: undefined });
  read.move(100);
  expect(read.translateX.value).toBe(0);
  read.end(100);
  expect(read.events).toEqual([]);
  const attendance = row({ leftConfirmsImmediately: true });
  attendance.move(-100);
  attendance.end(-100);
  expect(attendance.events).toEqual(["left"]);
});
