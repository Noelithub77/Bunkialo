import { Colors } from "@/constants/theme";
import type { LeaveTrip, TimetableSlot } from "@/types";
import { minuteOf } from "@/utils/clock";
import { haptic } from "@/utils/haptics";
import { courseInitials, dayLabel, momentOf, timeLabel, type LeaveCalendar } from "@/utils/leave";
import { coverage, dragEdge, edgeAt, edgeTime, minuteAt, type Edge, type Hours } from "@/utils/leave-slider";
import { useState } from "react";
import { View } from "react-native";
import { appFont, Text } from "@/components/ui/text";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  scrollTo, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useTicketColors } from "./ticket";

const HEIGHT = 254;
const GAP = 4;
const PAD = 11;
const SHOWN = 5;
const GRIP = 48;
/** The yellow never gets shorter than this at an end, so there is always something to hold. */
const HOLD = 22 / HEIGHT;
const SCREEN_EDGE = 34;
/** The most the strip moves in one frame, about three days a second. */
const EDGE_SPEED = 3.5;
const SHORTEST_MINUTES = 60;
const INK = Colors.dark.onAmber;
// Animated views take no class names here, so theirs are plain styles.
const LINE = { width: 22, height: 4, borderRadius: 2, backgroundColor: INK };

type Side = "start" | "end";
interface Motion {
  start: Edge;
  end: Edge;
  /** What the finger holds: its place in the strip, its height and the column it last settled on. */
  held: { side: Side; x: number; y: number; column: number } | null;
}
interface Drawn {
  /** Top and bottom of the yellow in each day. */
  days: [top: number, bottom: number][];
  start: Edge;
  end: Edge;
}

const ease = (from: number, to: number, share: number) => {
  "worklet";
  return Math.abs(to - from) < 0.0008 ? to : from + (to - from) * share;
};
const holdable = ({ day, y }: Edge, side: Side): Edge => {
  "worklet";
  return { day, y: side === "start" ? Math.min(y, 1 - HOLD) : Math.max(y, HOLD) };
};
const drawnFor = (start: Edge, end: Edge, days: number): Drawn => {
  "worklet";
  const [first, last] = [holdable(start, "start"), holdable(end, "end")];
  return { days: Array.from({ length: days }, (_, day) => coverage(day, first, last)), start: first, end: last };
};

interface DaySliderProps {
  /** Where the slider starts. Later changes come back through `onChange`. */
  initial: LeaveTrip;
  trip: LeaveTrip;
  dates: string[];
  hours: Hours;
  earliest: number;
  calendar: LeaveCalendar;
  course: (slot: TimetableSlot) => { name: string; color: string };
  onChange: (trip: LeaveTrip) => void;
}

/** Days side by side. The yellow block is the trip, and both its ends slide through the days and hours. */
export function DaySlider({ initial, trip, dates, hours, earliest, calendar, course, onChange }: DaySliderProps) {
  const [viewport, setViewport] = useState(0);
  const width = Math.max(0, (viewport - PAD * 2 - GAP * (SHOWN - 1)) / SHOWN);
  const step = width + GAP;
  const days = dates.length;
  const stillness = useReducedMotion();
  const [edges] = useState(() => ({ start: edgeAt(initial.exitAt, dates, hours), end: edgeAt(initial.returnAt, dates, hours) }));
  const [floor] = useState(() => edgeAt(earliest, dates, hours));

  const motion = useSharedValue<Motion>({ ...edges, held: null });
  const drawn = useSharedValue<Drawn>(drawnFor(edges.start, edges.end, days));
  /** The motion that is fully drawn, so idle frames do nothing. */
  const rested = useSharedValue<Motion | null>(null);
  const scrollX = useSharedValue(0);
  /** The day to bring fully into view once an end is let go. */
  const reveal = useSharedValue(-1);
  const scroller = useAnimatedRef<Animated.ScrollView>();
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollX.value = event.contentOffset.x;
  });

  const report = (startDay: number, startMinute: number, endDay: number, endMinute: number) => {
    haptic("tick");
    onChange({ exitAt: edgeTime(startDay, startMinute, dates), returnAt: edgeTime(endDay, endMinute, dates) });
  };

  useFrameCallback(({ timeSincePreviousFrame }) => {
    if (width <= 0) return;
    if (reveal.value >= 0) {
      const left = reveal.value * step;
      const goal = Math.min(left, Math.max(scrollX.value, left + width + PAD * 2 - viewport));
      const next = Math.abs(goal - scrollX.value) < 1 ? goal : ease(scrollX.value, goal, 0.2);
      if (next === goal) reveal.value = -1;
      if (next !== scrollX.value) {
        scrollX.value = next;
        scrollTo(scroller, next, 0, false);
      }
    }
    if (motion.value === rested.value) return;
    let { start, end, held } = motion.value;

    if (held) {
      const limit = Math.max(0, days * step - GAP + PAD * 2 - viewport);
      const over = held.x > viewport - SCREEN_EDGE ? held.x - viewport + SCREEN_EDGE : Math.min(0, held.x - SCREEN_EDGE);
      if (over !== 0) {
        const next = Math.min(limit, Math.max(0, scrollX.value + Math.max(-EDGE_SPEED, Math.min(EDGE_SPEED, over / 10))));
        if (next !== scrollX.value) {
          scrollX.value = next;
          scrollTo(scroller, next, 0, false);
        }
      }
      const { column, ...edge } = dragEdge(held.x + scrollX.value - PAD, held.y, held.column, width, GAP, days);
      const shortest = SHORTEST_MINUTES / (hours.to - hours.from);
      const [first, last] = held.side === "start" ? [edge, end] : [start, edge];
      const fits = last.day + last.y - first.day - first.y >= shortest && (held.side === "end" || first.day + first.y >= floor.day + floor.y);
      const before = held.side === "start" ? start : end;
      if (fits) {
        if (held.side === "start") start = edge;
        else end = edge;
      }
      if (column !== held.column) held = { ...held, column };
      if (start !== motion.value.start || end !== motion.value.end || held !== motion.value.held) motion.value = { start, end, held };
      if (fits && (edge.day !== before.day || minuteAt(edge.y, hours) !== minuteAt(before.y, hours))) {
        scheduleOnRN(report, start.day, minuteAt(start.y, hours), end.day, minuteAt(end.y, hours));
      }
    }

    // The held end stays under the finger. Everything else eases into place.
    const goal = drawnFor(start, end, days);
    const now = drawn.value;
    const share = stillness ? 1 : 1 - Math.pow(0.76, (timeSincePreviousFrame ?? 16.7) / 16.7);
    const holdsStart = held?.side === "start";
    const holdsEnd = held?.side === "end";
    const near = (from: number, to: number, holding: boolean) => ease(from, to, holding && Math.abs(to - from) < 0.12 ? 1 : share);
    let moved = false;
    const next: Drawn = {
      days: goal.days.map(([top, bottom], day): [number, number] => {
        const old = now.days[day];
        const both: [number, number] = [
          near(old[0], top, holdsStart && day === start.day), near(old[1], bottom, holdsEnd && day === end.day),
        ];
        if (both[0] !== old[0] || both[1] !== old[1]) moved = true;
        return both;
      }),
      start: { day: ease(now.start.day, goal.start.day, share), y: near(now.start.y, goal.start.y, holdsStart) },
      end: { day: ease(now.end.day, goal.end.day, share), y: near(now.end.y, goal.end.y, holdsEnd) },
    };
    if (moved || next.start.day !== now.start.day || next.start.y !== now.start.y || next.end.day !== now.end.day || next.end.y !== now.end.y) {
      drawn.value = next;
    } else if (!held) {
      rested.value = motion.value;
    }
  });

  const shift = (side: Side, minutes: number) => {
    const edge = motion.value[side];
    const other = motion.value[side === "start" ? "end" : "start"];
    const y = edge.y + minutes / (hours.to - hours.from);
    const { day, y: height } = dragEdge(edge.day * step + width / 2, y, edge.day, width, GAP, days);
    const moved = { day, y: height };
    const [first, last] = side === "start" ? [moved, other] : [other, moved];
    if (last.day + last.y - first.day - first.y <= 0 || (side === "start" && first.day + first.y < floor.day + floor.y)) return;
    motion.value = { start: first, end: last, held: null };
    reveal.value = moved.day;
    report(first.day, minuteAt(first.y, hours), last.day, minuteAt(last.y, hours));
  };

  const grip = { motion, drawn, scrollX, reveal, width, step, hours, onShift: shift };
  const firstShown = Math.max(0, Math.min(edges.start.day - (edges.end.day - edges.start.day < SHOWN - 1 ? 1 : 0), days - SHOWN));

  return (
    <View className="py-3" onLayout={(event) => setViewport(event.nativeEvent.layout.width)}>
      {width > 0 && (
        <Animated.ScrollView
          ref={scroller} horizontal showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16}
          contentContainerStyle={{ paddingHorizontal: PAD }}
          onContentSizeChange={() => {
            if (scrollX.value === 0 && firstShown > 0) scroller.current?.scrollTo({ x: firstShown * step, animated: false });
          }}
        >
          <View>
            <View className="flex-row" style={{ gap: GAP }}>
              {dates.map((date, day) => (
                <DayColumn key={date} day={day} date={date} width={width} hours={hours} trip={trip} calendar={calendar} course={course} drawn={drawn} />
              ))}
            </View>
            <Grip {...grip} side="start" label={timeLabel(trip.exitAt)} />
            <Grip {...grip} side="end" label={timeLabel(trip.returnAt)} />
          </View>
        </Animated.ScrollView>
      )}
    </View>
  );
}

const LABEL_HEIGHT = 24;

function DayColumn({ day, date, width, hours, trip, calendar, course, drawn }: {
  day: number; date: string; width: number; drawn: SharedValue<Drawn>;
} & Pick<DaySliderProps, "hours" | "trip" | "calendar" | "course">) {
  const { theme, dark } = useTicketColors();
  const fill = useAnimatedStyle(() => {
    const [top, bottom] = drawn.value.days[day];
    const height = Math.max(0, bottom - top) * HEIGHT;
    return { top: top * HEIGHT, height, borderRadius: Math.min(12, height / 2) };
  });
  const within = momentOf(date, 24 * 60) > trip.exitAt && momentOf(date, 0) < trip.returnAt;
  const classes = calendar.hasClasses(date)
    ? calendar.slots.filter(({ dayOfWeek }) => dayOfWeek === new Date(momentOf(date, 0)).getDay()) : [];
  const length = hours.to - hours.from;

  return (
    <View style={{ width }}>
      <Text
        numberOfLines={1} className="text-center text-[12px] font-semibold"
        style={{ height: LABEL_HEIGHT, color: within ? theme.text : theme.textSecondary, opacity: within ? 1 : 0.7 }}
      >
        {dayLabel(momentOf(date, 0))}
      </Text>
      <View className="overflow-hidden rounded-[13px]" style={{ height: HEIGHT, backgroundColor: dark ? "#0C0C0C" : theme.group }}>
        <Animated.View style={[{ position: "absolute", left: 0, right: 0, backgroundColor: Colors.accent }, fill]} />
        {classes.map((slot) => {
          const [starts, ends] = [minuteOf(slot.startTime), minuteOf(slot.endTime)];
          const missed = momentOf(date, ends) > trip.exitAt && momentOf(date, starts) < trip.returnAt;
          const { name, color } = course(slot);
          const top = ((starts - hours.from) / length) * HEIGHT + 2;
          const height = ((ends - starts) / length) * HEIGHT - 3;
          return missed ? (
            <View key={slot.id} accessibilityLabel={`${name} missed`} className="absolute right-[5px] w-[5px] rounded-full" style={{ top, height, backgroundColor: "#D92D20" }} />
          ) : (
            <View key={slot.id} className="absolute left-1 right-1 items-center justify-center overflow-hidden rounded-md" style={{ top, height, backgroundColor: `${color}2E` }}>
              <Text numberOfLines={1} className="text-[10.5px] font-bold" style={{ color: dark ? color : theme.text }}>{courseInitials(name)}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function Grip({ side, label, motion, drawn, scrollX, reveal, width, step, hours, onShift }: {
  side: Side; label: string; motion: SharedValue<Motion>; drawn: SharedValue<Drawn>; scrollX: SharedValue<number>; reveal: SharedValue<number>;
  width: number; step: number; hours: Hours; onShift: (side: Side, minutes: number) => void;
}) {
  const atStart = side === "start";
  const pan = usePanGesture({
    minDistance: 1,
    maxPointers: 1,
    onActivate: (event) => {
      "worklet";
      const edge = motion.value[side];
      // Measured from the handle itself, so the end keeps its distance to the finger.
      motion.value = {
        ...motion.value,
        held: { side, x: edge.day * step + PAD - scrollX.value + event.x, y: edge.y, column: edge.day },
      };
      reveal.value = -1;
      scheduleOnRN(haptic, "selection");
    },
    onUpdate: (event) => {
      "worklet";
      const { held } = motion.value;
      if (held?.side !== side) return;
      motion.value = { ...motion.value, held: { ...held, x: held.x + event.changeX, y: held.y + event.changeY / HEIGHT } };
    },
    onFinalize: () => {
      "worklet";
      if (motion.value.held?.side !== side) return;
      const { day, y } = motion.value[side];
      const settled = { day, y: (minuteAt(y, hours) - hours.from) / (hours.to - hours.from) };
      motion.value = { ...motion.value, [side]: settled, held: null };
      reveal.value = day;
    },
  });
  const place = useAnimatedStyle(() => {
    const { day, y } = drawn.value[side];
    return { transform: [{ translateX: day * step }, { translateY: LABEL_HEIGHT + y * HEIGHT - (atStart ? 6 : GRIP - 6) }] };
  });
  const text = useAnimatedStyle(() => {
    const { start, end } = drawn.value;
    const same = motion.value.start.day === motion.value.end.day;
    const room = (atStart ? (same ? end.y : 1) - start.y : end.y - (same ? start.y : 0)) * HEIGHT;
    return { opacity: room < (same ? 70 : 36) ? 0 : 1 };
  });
  const line = useAnimatedStyle(() => ({ transform: [{ scaleX: motion.value.held?.side === side ? 1.5 : 1 }] }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        accessible accessibilityRole="adjustable" accessibilityLabel={atStart ? "Leave" : "Back"} accessibilityValue={{ text: label }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) => onShift(side, nativeEvent.actionName === "increment" ? 30 : -30)}
        style={[{
          position: "absolute", left: 0, top: 0, width, height: GRIP, paddingVertical: 13, gap: 4,
          alignItems: "center", justifyContent: atStart ? "flex-start" : "flex-end",
        }, place]}
      >
        {atStart && <Animated.View style={[LINE, line]} />}
        <Animated.Text numberOfLines={1} style={[appFont,{ color: INK, fontWeight: "700", fontSize: width < 58 ? 11 : 12.5 }, text]}>{label}</Animated.Text>
        {!atStart && <Animated.View style={[LINE, line]} />}
      </Animated.View>
    </GestureDetector>
  );
}
