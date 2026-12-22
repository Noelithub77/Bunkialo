import { floors } from "@/data/campus-map";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { projection, roundedLine, STACK_TILT } from "@/utils/campus-map/drawing";
import { placeTags } from "@/utils/campus-map/layout";
import { campusRooms } from "@/utils/campus-map/places";
import { findRoute } from "@/utils/campus-map/route";
import Svg, { Path } from "react-native-svg";
import { StackFloor } from "./floor-stack";
import { RouteEnds } from "./map-marks";
import { mapPalette } from "./palette";

const START = ["r101"];
const GOAL = ["r116"];
const project = projection(STACK_TILT, 0.3, 80, 38);

/** Old acad's ground floor with one short walk drawn on it. */
export default function MapHero() {
  const palette = mapPalette(useColorScheme() === "dark");
  const line = findRoute(START, GOAL)?.legs[0].points.map(([x, y]) => project(x, y, 2)) ?? [];
  const spot = (id: string, name: string) => {
    const room = campusRooms.get(id);
    return room ? { name, at: project(room.x + room.width / 2, room.y + room.height / 2, 24) } : null;
  };
  const tags = placeTags(spot(START[0], "Your class"), spot(GOAL[0], "Professor"), 1.2, 360);
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 258">
      <StackFloor floor={floors.AA} project={project} starts={START} goals={GOAL} palette={palette} />
      <Path
        d={roundedLine(line, 7)} stroke={palette.accent} strokeWidth={3.2}
        strokeLinecap="round" strokeLinejoin="round" fill="none"
      />
      <RouteEnds {...tags} scale={1.2} palette={palette} />
    </Svg>
  );
}
