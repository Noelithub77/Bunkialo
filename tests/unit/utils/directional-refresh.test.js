import { expect, test } from "vitest";
import fs from "node:fs";
import vm from "node:vm";
import { stripTypeScriptTypes } from "node:module";
import { getRefreshGestureDirection } from "@/utils/refresh-gesture";

// One module instance and store shared by every screen, as in the app.
const createScreens = () => {
  let state = { isTabSwipeActive: false };
  const subscribers = new Set();
  const feedback = [];
  let enabled = [];
  const store = Object.assign((select) => select(state), {
    getState: () => state,
    subscribe: (callback) => { subscribers.add(callback); return () => subscribers.delete(callback); },
  });
  const source = stripTypeScriptTypes(fs.readFileSync("src/hooks/use-directional-refresh.ts", "utf8")
    .replace(/^import[^\n]*;\n/gm, "").replace("export function", "function"));
  const context = vm.createContext({
    haptic: (kind) => feedback.push(kind),
    useGestureUiStore: store, getRefreshGestureDirection, Symbol,
    useCallback: (callback) => callback, useEffect: (callback) => callback(),
    useRef: (current) => ({ current }),
    useState: (value) => [typeof value === "function" ? value() : value, (next) => enabled.push(next)],
  });
  vm.runInContext(source + "\nglobalThis.create = useDirectionalRefresh;", context);
  const swipe = (active) => {
    const previous = state;
    state = { isTabSwipeActive: active };
    subscribers.forEach((callback) => callback(state, previous));
  };
  const screen = () => {
    let calls = 0;
    const own = [];
    enabled = own;
    const hook = context.create(() => { calls++; });
    const run = (action) => { enabled = own; action(); };
    return {
      hook, enabled: own, calls: () => calls,
      start: () => run(() => hook.touchHandlers.onTouchStart({ nativeEvent: { pageX: 100, pageY: 100 } })),
      move: (dx, dy) => run(() => hook.touchHandlers.onTouchMove({ nativeEvent: { pageX: 100 + dx, pageY: 100 + dy } })),
      swipe: (active) => run(() => swipe(active)),
    };
  };
  return { screen, feedback };
};

test("horizontal drift disables the indicator and blocks delayed refresh callbacks", () => {
  const p = createScreens().screen(); p.start(); p.move(60, 12); p.move(80, 100); p.hook.onRefresh();
  expect(p.enabled).toContain(false); expect(p.calls()).toBe(0);
});
test("a pager swipe cancels a potential pull even after the pager returns idle", () => {
  const screens = createScreens(); const p = screens.screen();
  p.start(); p.move(2, 20); p.swipe(true); p.swipe(false); p.hook.onRefresh();
  expect(p.calls()).toBe(0);
  expect(screens.feedback).toEqual([]);
});
test("a fresh vertical pull still refreshes exactly once", () => {
  const screens = createScreens(); const p = screens.screen();
  p.start(); p.move(50, 3); p.hook.onRefresh();
  p.start(); p.move(3, 60); p.hook.onRefresh(); p.hook.onRefresh();
  expect(p.calls()).toBe(1);
  expect(screens.feedback).toEqual(["action"]);
});
test("a tab swipe only updates the screen under the finger", () => {
  const screens = createScreens(); const touched = screens.screen(); const other = screens.screen();
  touched.start(); touched.swipe(true);
  expect(touched.enabled).toEqual([true, false]);
  expect(other.enabled).toEqual([]);
});
