import { floors } from "@/data/campus-map";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { projection, roundedLine, STACK_TILT } from "@/utils/campus-map/drawing";
import { campusRooms } from "@/utils/campus-map/places";
import { findRoute } from "@/utils/campus-map/route";
import Svg, { Path } from "react-native-svg";
import { StackFloor } from "./floor-stack";
import { MapDot, MapPin } from "./map-marks";
import { mapPalette } from "./palette";

const START = ["r101"];
const GOAL = ["r116"];
const project = projection(STACK_TILT, 0.3, 80, 38);

/** Old acad's ground floor with one short walk drawn on it. */
export default function MapHero() {
  const palette = mapPalette(useColorScheme() === "dark");
  const line = findRoute(START, GOAL)?.legs[0].points.map(([x, y]) => project(x, y, 2)) ?? [];
  const cabin = campusRooms.get(GOAL[0]);
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 258">
      <StackFloor floor={floors.AA} project={project} starts={START} goals={GOAL} palette={palette} />
      <Path
        d={roundedLine(line, 7)} stroke={palette.accent} strokeWidth={3.2}
        strokeLinecap="round" strokeLinejoin="round" fill="none"
      />
      {line[0] ? <MapDot at={line[0]} radius={4.6} palette={palette} /> : null}
      {cabin ? (
        <MapPin at={project(cabin.x + cabin.width / 2, cabin.y + cabin.height / 2, 24)} scale={1.35} palette={palette} />
      ) : null}
    </Svg>
  );
}
