import { expect, test } from "vitest";
import fs from "node:fs";
import vm from "node:vm";

// Exercise the shipped adapter's actual event handlers without a native renderer.
const createPager = (initialIndex = 2) => {
  const refs = [];
  const timers = new Set();
  const alignments = [];
  const moves = [];
  const selections = [];
  const source = fs.readFileSync("node_modules/react-native-tab-view/lib/module/PagerViewAdapter.js", "utf8")
    .replace(/^import .*;\n/gm, "")
    .replace("export function PagerViewAdapter", "function PagerViewAdapter");
  const animatedValue = () => ({ setValue() {}, addListener: () => "listener", removeListener() {} });
  const context = vm.createContext({
    React: {
      useRef: (value) => { const ref = { current: value }; refs.push(ref); return ref; },
      useState: (value) => [value, () => {}],
      useEffect() {}, useMemo: (callback) => callback(),
      Children: { map: (children, callback) => children.map(callback) },
      isValidElement: () => true,
    },
    Animated: {
      createAnimatedComponent: () => "Pager",
      add: () => 0,
      event: (_mapping, options) => (event) => options.listener(event),
    },
    Keyboard: { dismiss() {} }, Platform: { OS: "android" },
    StyleSheet: { create: (styles) => styles }, View: "View", ViewPager: "ViewPager",
    useLatestCallback: (callback) => callback,
    useAnimatedValue: animatedValue,
    _jsx: (type, props) => ({ type, props }),
    setTimeout: (callback) => { timers.add(callback); return callback; },
    clearTimeout: (callback) => timers.delete(callback),
  });
  vm.runInContext(source + "\n globalThis.adapter = PagerViewAdapter;", context);
  let jumpTo;
  const pager = context.adapter({
    animationEnabled: true,
    navigationState: { index: initialIndex, routes: Array.from({ length: 5 }, (_, key) => ({ key: String(key) })) },
    onIndexChange: (index) => selections.push(index),
    children: (props) => {
      jumpTo = props.jumpTo;
      return props.render([{ key: "scene" }]);
    },
  }).props;
  refs[1].current = {
    setPage: (index) => moves.push(index),
    setPageWithoutAnimation: (index) => alignments.push(index),
  };
  const state = (value) => pager.onPageScrollStateChanged({ nativeEvent: { pageScrollState: value } });
  const scroll = (position, offset) => pager.onPageScroll({ nativeEvent: { position, offset } });
  const flush = () => {
    const pending = [...timers];
    timers.clear();
    pending.forEach((callback) => callback());
  };
  return { pager, state, scroll, moves, alignments, selections, jumpTo, flush };
};

test("short intentional swipes advance in both directions after a native snap back", () => {
  for (const [position, offset, target] of [[2, 0.23, 3], [1, 0.77, 1]]) {
    const p = createPager();
    p.state("dragging"); p.scroll(position, offset); p.state("settling");
    p.scroll(2, 0); p.state("idle"); p.flush();
    expect(p.moves).toEqual([target]); expect(p.selections).toEqual([target]);
  }
});

test("small movements and already selected pages are never pulled to another page", () => {
  const small = createPager();
  small.state("dragging"); small.scroll(2, 0.1); small.state("idle"); small.flush();
  expect(small.moves).toEqual([]);
  const selected = createPager();
  selected.state("dragging"); selected.scroll(2, 0.3); selected.state("settling");
  selected.pager.onPageSelected({ nativeEvent: { position: 3 } });
  selected.state("idle"); selected.flush(); expect(selected.moves).toEqual([]);
});

test("a new gesture invalidates a delayed correction", () => {
  const p = createPager();
  p.state("dragging"); p.scroll(2, 0.3); p.state("idle"); p.state("dragging"); p.flush();
  expect(p.moves).toEqual([]);
  expect(p.alignments).toEqual([]);
});

test("a partial swipe toward Dashboard realigns Mess even after Android reports zero offset", () => {
  const p = createPager(3);
  p.state("dragging");
  p.scroll(2, 0.92);
  p.state("settling");
  // Compose emits a synthetic zero for the settled index before idle.
  p.scroll(3, 0);
  p.state("idle");
  p.flush();
  p.state("idle");
  p.flush();
  expect(p.alignments).toEqual([3]);
  expect(p.selections).toEqual([]);
});

test("Dashboard wins when Android delivers the selection just after idle", () => {
  const p = createPager(3);
  p.state("dragging");
  p.scroll(2, 0.38);
  p.state("settling");
  p.state("idle");
  p.pager.onPageSelected({ nativeEvent: { position: 2 } });
  p.flush();
  expect(p.alignments).toEqual([2]);
  expect(p.moves).toEqual([]);
  expect(p.selections).toEqual([2]);
});

test("a tab tap supersedes a short swipe before its correction fires", () => {
  const p = createPager(3);
  p.state("dragging");
  p.scroll(2, 0.75);
  p.state("idle");
  p.jumpTo("4");
  p.flush();
  expect(p.moves).toEqual([4]);
  expect(p.alignments).toEqual([]);
  expect(p.selections).toEqual([4]);
});
