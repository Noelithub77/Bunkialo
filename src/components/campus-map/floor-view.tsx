import { appFont } from "@/components/ui/text";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { floors } from "@/data/campus-map";
import type { CampusFloorId, CampusLinkKind, CampusPoint, CampusRoom, CampusRoute } from "@/types";
import { block, bounds, boxCorners, FLOOR_TILT, projection, roundedLine, unproject } from "@/utils/campus-map/drawing";
import { placeTags } from "@/utils/campus-map/layout";
import { campusRooms } from "@/utils/campus-map/places";
import { memo, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from "react-native-gesture-handler";
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import Svg, { Ellipse, G, Path, Text as SvgText } from "react-native-svg";
import { FloorSlab, MapDot, RouteEnds } from "./map-marks";
import { MAP_FONT, mapPalette, roomHeight, type MapPalette } from "./palette";

const ROOM_HEIGHT = 26;
const MARGIN = 60;
const TAG_SCALE = 2.1;
const MIN_ZOOM = 0.22;
const MAX_ZOOM = 1.7;
// Names run along the long side of the room they label.
const ALONG_WIDTH = (Math.atan2(FLOOR_TILT.yx, FLOOR_TILT.xx) * 180) / Math.PI;
const ALONG_HEIGHT = (Math.atan2(-FLOOR_TILT.yy, -FLOOR_TILT.xy) * 180) / Math.PI;

const canvasOf = (id: CampusFloorId) => {
  const flat = projection(FLOOR_TILT, 1, 0, 0);
  const floor = floors[id];
  const area = bounds([
    ...floor.walls,
    ...floor.rooms.flatMap(([, , , , x, y, width, height]) => boxCorners([x, y, width, height])),
  ].map(([x, y]) => flat(x, y)));
  const left = MARGIN - area.left;
  const top = MARGIN - area.top;
  return {
    floor, left, top,
    width: area.width + MARGIN * 2,
    height: area.height + MARGIN * 2,
    project: projection(FLOOR_TILT, 1, left, top),
  };
};

function RoomLabel({ room, center, color }: { room: CampusRoom; center: CampusPoint; color: string }) {
  const [x, y] = center;
  if (room.kind === "pond") {
    return (
      <G>
        <Ellipse cx={x} cy={y} rx={22} ry={12} fill="none" stroke={color} strokeWidth={1.6} />
        <Ellipse cx={x} cy={y} rx={11} ry={6} fill="none" stroke={color} strokeWidth={1.6} />
      </G>
    );
  }
  const tall = room.height > room.width;
  const long = Math.max(room.width, room.height);
  const service = room.kind === "stairs" || room.kind === "lift" ? room.kind : "";
  const name = service || room.name;
  // The letters average two thirds of their size, along an edge foreshortened by the tilt.
  const size = service ? 14 : Math.min(20, (long * 0.77) / (name.length * 0.66));
  if (name && size >= 13) {
    const angle = service ? 0 : tall ? ALONG_HEIGHT : ALONG_WIDTH;
    return (
      <SvgText
        x={x} y={y + size * 0.34} transform={`rotate(${angle} ${x} ${y})`}
        textAnchor="middle" fontFamily={MAP_FONT} fontSize={size} fill={color}
      >
        {name}
      </SvgText>
    );
  }
  if (!room.number || room.kind === "washroom") return null;
  return (
    <SvgText x={x} y={y + 6.5} textAnchor="middle" fontSize={room.number.length > 3 ? 16 : 18.5} {...appFont} fontWeight="600" fill={color}>
      {room.number}
    </SvgText>
  );
}

const FloorDrawing = memo(function FloorDrawing({ canvas, line, starts, goals, startName, goalName, selected, entry, palette }: {
  canvas: ReturnType<typeof canvasOf>;
  line: CampusPoint[];
  starts: string[];
  goals: string[];
  startName: string;
  goalName: string;
  selected: string | null;
  /** How the route arrives on and leaves this floor. */
  entry: { from?: CampusLinkKind; to?: CampusLinkKind };
  palette: MapPalette;
}) {
  const { floor, project, width, height } = canvas;
  const rooms = useMemo(() =>
    floor.rooms.flatMap(([id, , , , x, y, w, h]) => {
      const room = campusRooms.get(id);
      return room ? [{ room, depth: project(x + w / 2, y + h / 2)[1] }] : [];
    }).sort((a, b) => a.depth - b.depth).map(({ room }) => {
      const raised = roomHeight(room.kind, ROOM_HEIGHT);
      return { room, raised, shape: block(project, room, raised, 3.5, raised ? 2 : 9) };
    }), [floor, project]);
  const goal = rooms.find(({ room }) => goals.includes(room.id));
  const start = rooms.find(({ room }) => starts.includes(room.id));
  const first = line[0];
  const last = line[line.length - 1];
  const startAt = start?.shape.center ?? (first && !entry.from ? first : null);
  const tags = placeTags(
    startAt && { name: startName, at: startAt }, goal ? { name: goalName, at: goal.shape.center } : null, TAG_SCALE, width,
  );
  const isMarked = (x: number, y: number) =>
    [entry.from && first, entry.to && last].some((point) => point && Math.hypot(point[0] - x, point[1] - y) < 55);
  const mark = (point: CampusPoint, label: string, below: boolean) => {
    const text = {
      x: point[0], y: point[1] + (below ? 32 : -20), textAnchor: "middle" as const, fontFamily: MAP_FONT, fontSize: 21,
    };
    return (
      <>
        <MapDot at={point} radius={9} palette={palette} />
        {/* The outline keeps the word clear of the rooms behind it. */}
        <SvgText {...text} fill={palette.slab} stroke={palette.slab} strokeWidth={8} strokeLinejoin="round">{label}</SvgText>
        <SvgText {...text} fill={palette.text}>{label}</SvgText>
      </>
    );
  };

  return (
    <Svg width={width} height={height}>
      <FloorSlab floor={floor} project={project} thickness={30} radius={16} palette={palette} />
      {line.length > 1 ? (
        <Path
          d={roundedLine(line, 22)} stroke={palette.accent} strokeWidth={7}
          strokeLinecap="round" strokeLinejoin="round" fill="none"
        />
      ) : null}
      {rooms.map(({ room, raised, shape }) => {
        const colors = goals.includes(room.id)
          ? palette.goal
          : starts.includes(room.id) ? palette.start : palette.blocks[room.kind];
        const picked = selected === room.id;
        return (
          <G key={room.id}>
            {raised ? (
              <>
                <Path d={shape.walls[0]} fill={colors.left} />
                <Path d={shape.walls[1]} fill={colors.front} />
                <Path d={shape.walls[2]} fill={colors.right} />
              </>
            ) : null}
            <Path
              d={shape.top} fill={raised ? colors.top : "none"}
              stroke={picked ? palette.accent : raised ? colors.edge : palette.slabEdge} strokeWidth={picked ? 3.5 : 1.4}
            />
            {goal?.room.id === room.id || start?.room.id === room.id || (room.kind === "stairs" && isMarked(...shape.center)) ? null : <RoomLabel room={room} center={shape.center} color={colors.ink} />}
          </G>
        );
      })}
      {first && entry.from ? mark(first, entry.from, false) : null}
      {last && entry.to ? mark(last, entry.to, Boolean(entry.from)) : null}
      <RouteEnds {...tags} scale={TAG_SCALE} palette={palette} />
    </Svg>
  );
});

function roomAt(canvas: ReturnType<typeof canvasOf>, x: number, y: number): string | null {
  // Raised roofs cover what is behind them, so test them first and then the floor.
  for (const raised of [ROOM_HEIGHT, ROOM_HEIGHT / 2, 0]) {
    const [fx, fy] = unproject(FLOOR_TILT, [x - canvas.left, y - canvas.top], raised);
    const hit = canvas.floor.rooms.find(([, , , kind, rx, ry, w, h]) =>
      roomHeight(kind, ROOM_HEIGHT) === raised && fx >= rx && fx <= rx + w && fy >= ry && fy <= ry + h,
    );
    if (hit) return hit[0];
  }
  return null;
}

type FloorViewProps = {
  id: CampusFloorId;
  route: CampusRoute | null;
  starts: string[];
  goals: string[];
  startName: string;
  goalName: string;
  selected: string | null;
  onSelect: (roomId: string | null) => void;
};

export function FloorView(props: FloorViewProps) {
  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(null);
  return (
    <View
      className="flex-1 overflow-hidden"
      onLayout={({ nativeEvent: { layout } }) => setViewport({ width: layout.width, height: layout.height })}
    >
      {viewport ? <FloorCamera key={props.id} {...props} viewport={viewport} /> : null}
    </View>
  );
}

function FloorCamera({ id, route, starts, goals, startName, goalName, selected, onSelect, viewport }: FloorViewProps & {
  viewport: { width: number; height: number };
}) {
  const palette = mapPalette(useColorScheme() === "dark");
  const canvas = useMemo(() => canvasOf(id), [id]);
  const legIndex = route?.legs.findIndex((leg) => leg.floor === id) ?? -1;
  const { line, entry } = useMemo(() => ({
    line: route?.legs[legIndex]?.points.map(([x, y]) => canvas.project(x, y, 1)) ?? [],
    entry: { from: route?.links[legIndex - 1], to: legIndex < 0 ? undefined : route?.links[legIndex] },
  }), [canvas, legIndex, route]);

  // Frame the walk on this floor, or a marked room, or the whole floor.
  const target = useMemo(() => {
    const marked = [...goals, ...starts].flatMap((roomId) => campusRooms.get(roomId) ?? []).filter((room) => room.floor === id);
    const focus = line.length
      ? line
      : marked.slice(0, 1).map((room) => canvas.project(room.x + room.width / 2, room.y + room.height / 2));
    const area = focus.length
      ? bounds(focus)
      : { left: 0, top: 0, width: canvas.width, height: canvas.height };
    // Leave space around a walk for its labels. The whole floor already has a margin.
    const [spaceX, spaceY] = focus.length ? [330, 260] : [0, 0];
    const scale = Math.min(0.72, Math.max(MIN_ZOOM, Math.min(
      viewport.width / (area.width + spaceX), viewport.height / (area.height + spaceY),
    )));
    const x = area.left + area.width / 2;
    const y = area.top + area.height / 2;
    return {
      scale,
      x: viewport.width / 2 - canvas.width / 2 - (x - canvas.width / 2) * scale,
      y: viewport.height / 2 - canvas.height / 2 - (y - canvas.height / 2) * scale,
    };
  }, [canvas, goals, id, line, starts, viewport]);

  const scale = useSharedValue(target.scale * 0.82);
  const x = useSharedValue(target.x);
  const y = useSharedValue(target.y);
  const opacity = useSharedValue(0);

  useEffect(() => {
    const ease = { duration: 320, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System };
    scale.value = withTiming(target.scale, ease);
    x.value = withTiming(target.x, ease);
    y.value = withTiming(target.y, ease);
    opacity.value = withTiming(1, ease);
  }, [opacity, scale, target, x, y]);

  const { width, height } = canvas;
  const keepInView = () => {
    "worklet";
    // The floor's centre may roam, but some of the floor always stays on screen.
    const reachX = viewport.width / 2 + (width * scale.value) / 2 - 90;
    const reachY = viewport.height / 2 + (height * scale.value) / 2 - 90;
    const restX = viewport.width / 2 - width / 2;
    const restY = viewport.height / 2 - height / 2;
    x.value = Math.min(restX + reachX, Math.max(restX - reachX, x.value));
    y.value = Math.min(restY + reachY, Math.max(restY - reachY, y.value));
  };

  const pan = usePanGesture({
    averageTouches: true,
    onUpdate: (event) => {
      "worklet";
      x.value += event.changeX;
      y.value += event.changeY;
      keepInView();
    },
  });
  const pinch = usePinchGesture({
    onUpdate: (event) => {
      "worklet";
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scale.value * event.scaleChange));
      const ratio = next / scale.value;
      const focalX = event.focalX - width / 2;
      const focalY = event.focalY - height / 2;
      x.value = focalX - (focalX - x.value) * ratio;
      y.value = focalY - (focalY - y.value) * ratio;
      scale.value = next;
      keepInView();
    },
  });
  const select = (px: number, py: number) => onSelect(roomAt(canvas, px, py));
  const tap = useTapGesture({
    maxDistance: 10,
    onDeactivate: (event) => {
      "worklet";
      if (event.canceled) return;
      scheduleOnRN(
        select,
        (event.x - width / 2 - x.value) / scale.value + width / 2,
        (event.y - height / 2 - y.value) / scale.value + height / 2,
      );
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch, tap);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <View className="flex-1 overflow-hidden" accessibilityLabel={`${canvas.floor.code} floor plan`}>
        <Animated.View style={[{ position: "absolute", left: 0, top: 0, width, height }, style]}>
          <FloorDrawing
            canvas={canvas} line={line} starts={starts} goals={goals} startName={startName} goalName={goalName}
            selected={selected} entry={entry} palette={palette}
          />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
