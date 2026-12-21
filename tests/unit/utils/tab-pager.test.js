import { expect, test } from "vitest";
import fs from "node:fs";
import vm from "node:vm";

// Exercise the shipped adapter's event handlers with a minimal hook runtime and no native renderer.
const createPager = (initialIndex = 2) => {
  const slots = [];
  let slot = 0;
  const hook = (init) => {
    if (slot >= slots.length) slots.push(init());
    return slots[slot++];
  };
  const moves = [];
  const selections = [];
  let refreshes = 0;
  const timers = new Set();
  const source = fs.readFileSync("node_modules/react-native-tab-view/lib/module/PagerViewAdapter.js", "utf8")
    .replace(/^import .*;\n/gm, "")
    .replace("export function PagerViewAdapter", "function PagerViewAdapter");
  const animatedValue = () => ({ setValue() {}, addListener: () => "listener", removeListener() {} });
  const context = vm.createContext({
    React: {
      useRef: (value) => hook(() => ({ current: value })),
      useState: (value) => hook(() => [typeof value === "function" ? value() : value, () => {}]),
      useReducer: () => hook(() => [0, () => { refreshes++; }]),
      useEffect() {}, useMemo: (callback) => callback(),
      useSyncExternalStore: (_subscribe, get) => get(),
      Children: { map: (children, callback) => children.map(callback) },
      isValidElement: () => true,
    },
    Animated: {
      createAnimatedComponent: () => "Pager",
      add: () => 0,
      event: (_mapping, options) => (event) => options.listener?.(event),
    },
    Keyboard: { dismiss() {} }, Platform: { OS: "android" },
    StyleSheet: { create: (styles) => styles }, View: "View", ViewPager: "ViewPager",
    useLatestCallback: (callback) => callback,
    useAnimatedValue: animatedValue,
    setTimeout: (callback) => { timers.add(callback); return callback; },
    clearTimeout: (callback) => timers.delete(callback),
    _jsx: (type, props) => ({ type, props }),
  });
  vm.runInContext(source + "\n globalThis.adapter = PagerViewAdapter;", context);
  let jumpTo;
  let pager;
  const render = (swipeEnabled = true) => {
    slot = 0;
    pager = context.adapter({
      animationEnabled: true,
      swipeEnabled,
      navigationState: { index: initialIndex, routes: Array.from({ length: 5 }, (_, key) => ({ key: String(key) })) },
      onIndexChange: (index) => selections.push(index),
      children: (props) => {
        jumpTo = props.jumpTo;
        return props.render([{ key: "scene" }]);
      },
    }).props;
    // The pager ref is the second ref the adapter creates.
    slots[1].current = { setPage: (index) => moves.push(index), setPageWithoutAnimation: (index) => moves.push(`instant ${index}`) };
    return pager;
  };
  render();
  return {
    render,
    get pager() { return pager; },
    state: (value) => pager.onPageScrollStateChanged({ nativeEvent: { pageScrollState: value } }),
    scroll: (position, offset) => pager.onPageScroll({ nativeEvent: { position, offset } }),
    select: (position) => pager.onPageSelected({ nativeEvent: { position } }),
    jumpTo: (key) => jumpTo(key),
    // A busy JS thread can run pending timers before a late native selection arrives.
    runTimers: () => { const pending = [...timers]; timers.clear(); pending.forEach((callback) => callback()); },
    moves, selections, refreshes: () => refreshes,
  };
};

test("a quick flick to Mess stays on Mess when Android selects the page after idle", () => {
  const p = createPager(2);
  p.state("dragging"); p.scroll(2, 0.1);
  // Compose reports idle on release, before its snap animation reaches Mess.
  p.state("idle"); p.runTimers(); p.scroll(2, 0.9); p.scroll(3, 0); p.select(3);
  expect(p.moves).toEqual([]);
  expect(p.selections).toEqual([3]);
});

test("a short drag that native snaps back never moves to the neighbouring tab", () => {
  const p = createPager(3);
  p.state("dragging"); p.scroll(2, 0.75); p.state("idle"); p.runTimers(); p.scroll(3, 0);
  expect(p.moves).toEqual([]);
  expect(p.selections).toEqual([]);
});

test("a tab tap during a swipe is not undone when that swipe reports idle", () => {
  const p = createPager(3);
  p.state("dragging"); p.scroll(2, 0.6);
  p.jumpTo("4");
  p.scroll(3, 0); p.state("idle"); p.runTimers();
  expect(p.moves).toEqual([4]);
  expect(p.selections).toEqual([4]);
});

test("disabling swipes mid-drag waits until the pager is idle", () => {
  const p = createPager(2);
  p.state("dragging");
  expect(p.render(false).scrollEnabled).toBe(true);
  p.scroll(3, 0); p.state("idle");
  expect(p.refreshes()).toBe(1);
  expect(p.render(false).scrollEnabled).toBe(false);
});
