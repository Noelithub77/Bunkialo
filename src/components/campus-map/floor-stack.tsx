import { useColorScheme } from "@/hooks/use-color-scheme";
import { buildings, floors } from "@/data/campus-map";
import type { CampusFloor, CampusFloorId, CampusPoint, CampusRoute } from "@/types";
import { block, roundedLine, type Projection } from "@/utils/campus-map/drawing";
import { chipCenter, layoutFloors, placeTags, STACK_WIDTH, tagBox } from "@/utils/campus-map/layout";
import { campusRooms } from "@/utils/campus-map/places";
import { buildingFloors } from "@/utils/campus-map/route";
import { Fragment, memo, useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { BuildingRail, FloorSlab, LINK_WIDTH, LinkChip, RouteEnds, type LinkDirection } from "./map-marks";
import { mapPalette, roomHeight, type BlockColors, type MapPalette } from "./palette";

const ROOM_HEIGHT = 24;

function linkDirection(from: CampusFloorId, to: CampusFloorId, rightward: boolean): LinkDirection {
  const { building } = floors[from];
  if (building !== floors[to].building) return rightward ? "right" : "left";
  const order = buildingFloors(building);
  return order.indexOf(to) < order.indexOf(from) ? "up" : "down";
}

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
      <FloorSlab floor={floor} project={project} thickness={24} radius={6} outlined palette={palette} />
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

export function FloorStack({ ids, route, starts, goals, startName, goalName, onOpen }: {
  ids: CampusFloorId[];
  route: CampusRoute | null;
  starts: string[];
  goals: string[];
  startName: string;
  goalName: string;
  onOpen: (id: CampusFloorId) => void;
}) {
  const palette = mapPalette(useColorScheme() === "dark");
  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(null);
  const { placed, rails, height } = useMemo(() => layoutFloors(ids), [ids]);

  const walk = useMemo(() => {
    const project = (id: CampusFloorId) => placed.find((item) => item.floor.id === id)?.project;
    return route?.legs.map(({ floor, points }) => {
      const to = project(floor);
      return to ? points.map(([x, y]) => to(x, y, 2)) : [];
    }) ?? [];
  }, [placed, route]);

  const crossings = route?.links.flatMap((kind, index) => {
    const from = walk[index]?.at(-1);
    const to = walk[index + 1]?.[0];
    if (!from || !to) return [];
    const direction = linkDirection(route.legs[index].floor, route.legs[index + 1].floor, to[0] > from[0]);
    return [{ key: `${index}-${kind}`, kind, direction, from, to }];
  }) ?? [];

  const roomTop = (ids_: string[]): CampusPoint | null => {
    const room = campusRooms.get(ids_[0] ?? "");
    const item = placed.find(({ floor }) => floor.id === room?.floor);
    if (!room || !item) return null;
    return item.project(room.x + room.width / 2, room.y + room.height / 2, roomHeight(room.kind, ROOM_HEIGHT));
  };
  const goal = roomTop(goals);
  const start = roomTop(starts) ?? walk[0]?.[0] ?? null;
  const limits = (id?: string) => {
    const item = placed.find(({ floor }) => floor.id === campusRooms.get(id ?? "")?.floor);
    if (!item) return {};
    const { left, labelBox } = item;
    return labelBox.left > left ? { maxX: labelBox.left - 2 } : { minX: left };
  };
  const tags = placeTags(
    start && { name: startName, at: start, ...limits(starts[0]) },
    goal && { name: goalName, at: goal, ...limits(goals[0]) }, 1, STACK_WIDTH,
  );
  const names = [
    ...placed.map(({ labelBox }) => labelBox),
    ...[tags.start, tags.end].flatMap((tag) => (tag ? [tagBox(tag)] : [])),
  ];

  const ratio = viewport ? viewport.width / STACK_WIDTH : 1;
  const fit = viewport ? Math.min(ratio, 1.35, Math.max(viewport.height / height, 0.86 * ratio)) : 1;

  return (
    <View className="flex-1" onLayout={({ nativeEvent: { layout } }) => setViewport({ width: layout.width, height: layout.height })}>
      {viewport ? (
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center" }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ width: STACK_WIDTH * fit, height: height * fit }}>
            <Svg width={STACK_WIDTH * fit} height={height * fit} viewBox={`0 0 ${STACK_WIDTH} ${height}`}>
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
              {crossings.map(({ key, from, to }) => {
                const down = to[1] > from[1] ? 1 : -1;
                return (
                  <Path
                    key={key}
                    d={`M${from[0]} ${from[1]}C${from[0] + 10} ${from[1] + 22 * down} ${to[0] + 10} ${to[1] - 22 * down} ${to[0]} ${to[1]}`}
                    stroke={palette.accent} strokeWidth={2.4} strokeDasharray="0.1 6" strokeLinecap="round" fill="none"
                  />
                );
              })}
              {crossings.map(({ key, kind, direction, from, to }) => (
                <LinkChip
                  key={key} kind={kind} direction={direction}
                  at={chipCenter(from, to, direction === "left" || direction === "right", LINK_WIDTH[kind], names)}
                  palette={palette}
                />
              ))}
              <RouteEnds {...tags} palette={palette} />
              {rails.map((rail) => (
                <BuildingRail
                  key={rail.building} rail={rail} name={buildings[rail.building]} palette={palette}
                  stops={placed.flatMap(({ floor, stopY }) =>
                    floor.building === rail.building ? [{ id: floor.id, y: stopY, level: floor.level }] : [])}
                />
              ))}
            </Svg>
            {placed.map(({ floor, left, top, width, height: band, labelBox }) => (
              <Fragment key={floor.id}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${floor.code}, ${buildings[floor.building]}, ${floor.level}`}
                  onPress={() => onOpen(floor.id)}
                  className="absolute"
                  style={{ left: left * fit, top: top * fit, width: width * fit, height: band * fit }}
                />
                {/* The floor's name opens it too. Screen readers already have the button above. */}
                <Pressable
                  accessible={false}
                  hitSlop={8}
                  onPress={() => onOpen(floor.id)}
                  className="absolute"
                  style={{
                    left: labelBox.left * fit, top: labelBox.top * fit,
                    width: (labelBox.right - labelBox.left) * fit, height: (labelBox.bottom - labelBox.top) * fit,
                  }}
                />
              </Fragment>
            ))}
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
}
