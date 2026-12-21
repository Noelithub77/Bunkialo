import { expect, test } from "vitest";
import fs from "node:fs";
import vm from "node:vm";
import { transformWithOxc } from "vite";
import { useGestureUiStore } from "../../../src/stores/gesture-ui-store";

// Run the real hook and both carousels' JSX handlers with native event ordering.
async function createCarousel(kind = "meal") {
  const focusEffects = [];
  const feedback = [];
  const jsx = (type, props) => ({ type, props });
  const context = vm.createContext({
    useRef: (current) => ({ current }),
    useState: (value) => [typeof value === "function" ? value() : value, () => {}],
    useEffect() {},
    useCallback: (callback) => callback,
    useMemo: (callback) => callback(),
    useFocusEffect: (callback) => focusEffects.push(callback),
    useGestureUiStore,
    haptic: (effect) => feedback.push(effect),
    useColorScheme: () => "dark", Colors: { dark: {}, light: {}, status: {} },
    getNearbyMeals: () => ({ meals: [{ type: "breakfast" }], initialIndex: 0 }),
    useBunkStore: (selector) => selector({ courses: [] }),
    getNearbySlots: () => [{ id: "slot", dayOfWeek: 1, startTime: "09:00", endTime: "10:00" }],
    View: "View", Text: "Text", Pressable: "Pressable", FlatList: "FlatList",
    jsxDEV: jsx,
    setTimeout: () => 1, clearTimeout() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {},
  });
  const evaluate = async (file) => {
    const { code } = await transformWithOxc(fs.readFileSync(file, "utf8"), file, {
      lang: "tsx",
      jsx: { runtime: "automatic", development: true },
    });
    const source = code
      .replace(/^import[\s\S]*?from ["'][^"']+["'];?\n/gm, "")
      .replace(/export function /g, "function ")
      .replace(/\b_jsxDEV\b/g, "jsxDEV");
    vm.runInContext(source, context);
  };
  await evaluate("src/hooks/use-carousel-gesture.ts");
  await evaluate(kind === "meal" ? "src/components/mess/meal-carousel.tsx" : "src/components/timetable/upnext-carousel.tsx");
  const now = new Date(2026, 11, 21, 9);
  const tree = kind === "meal" ? context.MealCarousel({ now }) : context.UpNextCarousel({ slots: [], now });
  const list = tree.props.children.find((child) => child?.type === "FlatList");
  const focusCleanups = focusEffects.map((effect) => effect());
  return { props: list.props, feedback, blur: () => focusCleanups.forEach((cleanup) => cleanup?.()) };
}

for (const kind of ["meal", "timetable"]) {
  test(`${kind} ticks once per manual swipe and stays quiet on automatic movement`, async () => {
    const c = await createCarousel(kind);
    const show = (index) => c.props.onViewableItemsChanged({ viewableItems: [{ index }] });
    show(1);
    expect(c.feedback).toEqual([]);
    c.props.onTouchStart();
    c.props.onScrollBeginDrag();
    c.props.onTouchEnd();
    show(2);
    show(3);
    c.props.onMomentumScrollEnd();
    show(0);
    expect(c.feedback).toEqual(["selection"]);
    c.props.onTouchStart();
    c.props.onScrollBeginDrag();
    c.props.onTouchCancel();
    show(1);
    expect(c.feedback).toEqual(["selection"]);
  });

  test(`${kind} carousel releases tab swiping on finger lift even if momentum never ends`, async () => {
    const c = await createCarousel(kind);
    c.props.onTouchStart();
    c.props.onScrollBeginDrag();
    expect(useGestureUiStore.getState().isHorizontalContentGestureActive).toBe(true);
    c.props.onScrollEndDrag({ nativeEvent: { velocity: { x: 1 } } });
    c.props.onTouchEnd();
    expect(useGestureUiStore.getState().isHorizontalContentGestureActive).toBe(false);
    // A late momentum callback must not lock tabs again.
    c.props.onMomentumScrollEnd();
    expect(useGestureUiStore.getState().isHorizontalContentGestureActive).toBe(false);
  });

  for (const end of ["cancel", "blur"]) {
    test(`${kind} carousel releases tab swiping on ${end}`, async () => {
      const c = await createCarousel(kind);
      c.props.onTouchStart(); c.props.onScrollBeginDrag();
      if (end === "cancel") c.props.onTouchCancel(); else c.blur();
      expect(useGestureUiStore.getState().isHorizontalContentGestureActive).toBe(false);
    });
  }
}

test("a carousel cannot disable an already moving tab pager", async () => {
  const c = await createCarousel();
  useGestureUiStore.getState().setTabSwipeActive(true);
  try {
    c.props.onTouchStart(); c.props.onScrollBeginDrag();
    expect(useGestureUiStore.getState().isHorizontalContentGestureActive).toBe(false);
  } finally {
    c.props.onTouchEnd();
    useGestureUiStore.getState().setTabSwipeActive(false);
  }
});

test("a hidden carousel cannot release another carousel's touch", async () => {
  const meal = await createCarousel();
  const timetable = await createCarousel("timetable");
  meal.props.onTouchStart();
  timetable.props.onTouchStart();
  meal.blur();
  expect(useGestureUiStore.getState().isHorizontalContentGestureActive).toBe(true);
  timetable.props.onTouchCancel();
  expect(useGestureUiStore.getState().isHorizontalContentGestureActive).toBe(false);
});
