import type { CampusPoint } from "@/types";
import { boxCorners, roundedPolygon, type Projection } from "@/utils/campus-map/drawing";
import { Circle, G, Path } from "react-native-svg";
import type { CampusFloor } from "@/types";
import type { MapPalette } from "./palette";

export function MapPin({ at: [x, y], scale = 1, palette }: { at: CampusPoint; scale?: number; palette: MapPalette }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path
        d="M0 0C-1.4-5-9-9-9-17a9 9 0 0 1 18 0C9-9 1.4-5 0 0Z"
        fill={palette.goal.top} stroke="#000000" strokeWidth={1.6}
      />
      <Circle cx={0} cy={-17} r={3.3} fill="#000000" />
    </G>
  );
}

export function MapDot({ at: [x, y], radius, palette }: { at: CampusPoint; radius: number; palette: MapPalette }) {
  return (
    <Circle cx={x} cy={y} r={radius} fill={palette.hollow} stroke={palette.accent} strokeWidth={radius / 2} />
  );
}

/** The floor plate and its gardens. */
export function FloorSlab({ floor, project, thickness, radius, palette }: {
  floor: CampusFloor;
  project: Projection;
  thickness: number;
  radius: number;
  palette: MapPalette;
}) {
  return (
    <>
      <Path d={roundedPolygon(floor.walls.map(([x, y]) => project(x, y, -thickness)), radius)} fill={palette.slabSide} />
      <Path
        d={roundedPolygon(floor.walls.map(([x, y]) => project(x, y)), radius)}
        fill={palette.slab} stroke={palette.slabEdge} strokeWidth={1}
      />
      {floor.yards.map((yard) => (
        <Path
          key={yard.join()}
          d={roundedPolygon(boxCorners(yard).map(([x, y]) => project(x, y)), radius)}
          fill={palette.yard}
        />
      ))}
    </>
  );
}
