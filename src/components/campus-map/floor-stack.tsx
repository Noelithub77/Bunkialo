import { useColorScheme } from "@/hooks/use-color-scheme";
import { buildings, floors } from "@/data/campus-map";
import type { CampusFloor, CampusFloorId, CampusLinkKind, CampusPoint, CampusRoute } from "@/types";
import { block, bounds, projection, roundedLine, STACK_TILT, type Projection } from "@/utils/campus-map/drawing";
import { campusRooms } from "@/utils/campus-map/places";
import { memo, useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Svg, { G, Path, Text as SvgText } from "react-native-svg";
import { FloorSlab, MapDot, MapPin } from "./map-marks";
import { MAP_FONT, mapPalette, roomHeight, type BlockColors, type MapPalette } from "./palette";

const WIDTH = 360;
const SPACING = 134;
const SCALE = 0.26;
const ROOM_HEIGHT = 24;
const LABEL_ROOM = 48;
// Space on the right for the stairs and bridge between floors.
const LINK_ROOM = 22;

const LINK_LABEL: Record<CampusLinkKind, string> = { stairs: "stairs", lift: "lift", bridge: "bridge", outside: "outside" };

/** One floor of the stack. Rooms of a colour share a path to keep the drawing light. */
export const StackFloor = memo(function StackFloor({ floor, project, starts, goals, palette }: {
  floor: CampusFloor;
  project: Projection;
  starts: string[];
  goals: string[];
  palette: MapPalette;
}) {
  const layers = useMemo(() => {
    const groups = new Map<BlockColors, { front: string; side: string; top: string }>();
    for (const [id, , , kind, x, y, width, height] of floor.rooms) {
      const colors = goals.includes(id) ? palette.goal : starts.includes(id) ? palette.start : palette.blocks[kind];
      const raised = roomHeight(kind, ROOM_HEIGHT);
      if (!raised) continue;
      const { walls: [left, front, right], top } = block(project, { x, y, width, height }, raised, 3.5, 1);
      const group = groups.get(colors) ?? { front: "", side: "", top: "" };
      groups.set(colors, { side: group.side + left + right, front: group.front + front, top: group.top + top });
    }
    return [...groups];
  }, [floor, goals, palette, project, starts]);

  return (
    <G>
      <FloorSlab floor={floor} project={project} thickness={24} radius={6} palette={palette} />
      {layers.map(([colors, { side, front }]) => (
        <G key={colors.top}>
          <Path d={side} fill={colors.left} />
          <Path d={front} fill={colors.front} />
        </G>
      ))}
      {layers.map(([colors, { top }]) => (
        <Path key={colors.top} d={top} fill={colors.top} stroke={colors.edge} strokeWidth={0.6} />
      ))}
    </G>
  );
});

function place(ids: CampusFloorId[]) {
  let top = 14;
  const placed = ids.map((id) => {
    const floor = floors[id];
    const flat = bounds(floor.walls.map(([x, y]) => projection(STACK_TILT, 1, 0, 0)(x, y)));
    const scale = Math.min(SCALE, (WIDTH - LABEL_ROOM - LINK_ROOM) / flat.width);
    const project = projection(
      STACK_TILT, scale, WIDTH - LINK_ROOM - (flat.left + flat.width) * scale, top - flat.top * scale,
    );
    const height = Math.max(SPACING, flat.height * scale - 14);
    const item = { floor, project, top, height };
    top += height;
    return { ...item, bottom: item.top + flat.height * scale };
  });
  return { placed, height: Math.max(...placed.map((item) => item.bottom)) + 16 };
}

export function FloorStack({ ids, route, starts, goals, onOpen }: {
  ids: CampusFloorId[];
  route: CampusRoute | null;
  starts: string[];
  goals: string[];
  onOpen: (id: CampusFloorId) => void;
}) {
  const palette = mapPalette(useColorScheme() === "dark");
  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(null);
  const { placed, height } = useMemo(() => place(ids), [ids]);

  const walk = useMemo(() => {
    const project = (id: CampusFloorId) => placed.find((item) => item.floor.id === id)?.project;
    return route?.legs.map(({ floor, points }) => {
      const to = project(floor);
      return to ? points.map(([x, y]) => to(x, y, 2)) : [];
    }) ?? [];
  }, [placed, route]);

  const roomTop = (ids_: string[]): CampusPoint | null => {
    const room = campusRooms.get(ids_[0] ?? "");
    const item = placed.find(({ floor }) => floor.id === room?.floor);
    if (!room || !item) return null;
    return item.project(room.x + room.width / 2, room.y + room.height / 2, roomHeight(room.kind, ROOM_HEIGHT));
  };
  const goal = roomTop(goals);
  const start = walk[0]?.[0] ?? roomTop(starts);

  const ratio = viewport ? viewport.width / WIDTH : 1;
  const fit = viewport ? Math.min(ratio, 1.35, Math.max(viewport.height / height, 0.86 * ratio)) : 1;

  return (
    <View className="flex-1" onLayout={({ nativeEvent: { layout } }) => setViewport({ width: layout.width, height: layout.height })}>
      {viewport ? (
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center" }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ width: WIDTH * fit, height: height * fit }}>
            <Svg width={WIDTH * fit} height={height * fit} viewBox={`0 0 ${WIDTH} ${height}`}>
              {placed.map(({ floor, project }) => (
                <StackFloor
                  key={floor.id} floor={floor} project={project} starts={starts} goals={goals} palette={palette}
                />
              ))}
              {walk.map((points, index) => (
                <Path
                  key={`${route?.legs[index].floor}`} d={roundedLine(points, 6)}
                  stroke={palette.accent} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none"
                />
              ))}
              {walk.slice(1).map((next, index) => {
                const from = walk[index][walk[index].length - 1];
                const [to] = next;
                const down = to[1] > from[1] ? 1 : -1;
                const bend = 14;
                const label = LINK_LABEL[route?.links[index] ?? "stairs"];
                const text = {
                  x: Math.min(WIDTH - 2, Math.max(from[0], to[0]) + 62), y: (from[1] + to[1]) / 2 + 4, textAnchor: "end" as const, fontFamily: MAP_FONT, fontSize: 12.5,
                };
                return (
                  <G key={`link-${route?.legs[index].floor}`}>
                    <Path
                      d={`M${from[0]} ${from[1]}C${from[0] + bend} ${from[1] + 26 * down} ${to[0] + bend} ${to[1] - 30 * down} ${to[0]} ${to[1]}`}
                      stroke={palette.accent} strokeWidth={2.4} strokeDasharray="0.1 6" strokeLinecap="round" fill="none"
                    />
                    {/* The outline keeps the word clear of the floor behind it. */}
                    <SvgText {...text} fill={palette.hollow} stroke={palette.hollow} strokeWidth={5} strokeLinejoin="round">{label}</SvgText>
                    <SvgText {...text} fill={palette.text}>{label}</SvgText>
                  </G>
                );
              })}
              {start ? <MapDot at={start} radius={4.2} palette={palette} /> : null}
              {goal ? <MapPin at={goal} palette={palette} /> : null}
              {placed.map(({ floor, top }) => (
                <G key={floor.id}>
                  <SvgText x={2} y={top + 20} fontFamily={MAP_FONT} fontSize={19} fill={palette.text}>{floor.code}</SvgText>
                  <SvgText x={2} y={top + 35} fontSize={10.5} fill={palette.muted}>{buildings[floor.building]}</SvgText>
                  <SvgText x={2} y={top + 48} fontSize={10.5} fill={palette.muted}>{floor.level}</SvgText>
                </G>
              ))}
            </Svg>
            {placed.map(({ floor, top, height: band }) => (
              <Pressable
                key={floor.id}
                accessibilityRole="button"
                accessibilityLabel={`Open ${floor.code}, ${buildings[floor.building]}, ${floor.level}`}
                onPress={() => onOpen(floor.id)}
                className="absolute inset-x-0"
                style={{ top: top * fit, height: band * fit }}
              />
            ))}
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
}
