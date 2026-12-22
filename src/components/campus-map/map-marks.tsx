import type { CampusPoint } from "@/types";
import { boxCorners, roundedPolygon, type Projection } from "@/utils/campus-map/drawing";
import { Circle, G, Path, Text as SvgText } from "react-native-svg";
import type { CampusFloor } from "@/types";
import type { MapPalette } from "./palette";

const TAGS = { start: { word: "Start", width: 44 }, end: { word: "End", width: 36 } };

function EndTag({ end, at: [x, y], lean, scale, palette }: {
  end: keyof typeof TAGS;
  at: CampusPoint;
  /** Which way the tag moves off its point: left, centred or right. */
  lean: -1 | 0 | 1;
  scale: number;
  palette: MapPalette;
}) {
  const { word, width } = TAGS[end];
  const colors = end === "start" ? palette.start : palette.goal;
  const tail = lean * 5;
  const center = lean * (width / 2 - 9);
  const left = center - width / 2;
  const right = center + width / 2;
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path
        d={`M0 0L${tail - 5}-7H${left + 9}a9 9 0 0 1-9-9v-2a9 9 0 0 1 9-9H${right - 9}a9 9 0 0 1 9 9v2a9 9 0 0 1-9 9H${tail + 5}Z`}
        fill={colors.top} stroke={palette.hollow} strokeWidth={1.6} strokeLinejoin="round"
      />
      <SvgText x={center} y={-12.6} textAnchor="middle" fontSize={12.5} fontWeight="700" fill={colors.ink}>{word}</SvgText>
    </G>
  );
}

/** Names both ends of the walk. Tags of nearby rooms lean apart so neither is covered. */
export function RouteEnds({ start, end, scale = 1, palette }: {
  start: CampusPoint | null;
  end: CampusPoint | null;
  scale?: number;
  palette: MapPalette;
}) {
  let startLean: -1 | 0 | 1 = 0;
  let endLean: -1 | 0 | 1 = 0;
  if (start && end && Math.abs(start[0] - end[0]) < 46 * scale && Math.abs(start[1] - end[1]) < 30 * scale) {
    [startLean, endLean] = start[0] <= end[0] ? [-1, 1] : [1, -1];
  }
  return (
    <>
      {start ? <EndTag end="start" at={start} lean={startLean} scale={scale} palette={palette} /> : null}
      {end ? <EndTag end="end" at={end} lean={endLean} scale={scale} palette={palette} /> : null}
    </>
  );
}

/** Where the walk changes floors. */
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
