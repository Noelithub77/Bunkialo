import type { CampusFloor, CampusLinkKind, CampusPoint } from "@/types";
import { boxCorners, roundedPolygon, type Projection } from "@/utils/campus-map/drawing";
import { Circle, G, Path, Rect, Text as SvgText } from "react-native-svg";
import { MAP_FONT, type MapPalette } from "./palette";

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

const ARROWS = {
  up: "M0 6V-6M-4.5-1.5L0-6L4.5-1.5",
  down: "M0-6V6M-4.5 1.5L0 6L4.5 1.5",
  left: "M6 0H-6M-1.5-4.5L-6 0L-1.5 4.5",
  right: "M-6 0H6M1.5-4.5L6 0L1.5 4.5",
};
export type LinkDirection = keyof typeof ARROWS;

export const LINK_WIDTH: Record<CampusLinkKind, number> = { stairs: 72, lift: 56, bridge: 74, outside: 80 };

/** Names the way between two floors and shows which way it goes. */
export function LinkChip({ kind, direction, at: [x, y], palette }: {
  kind: CampusLinkKind;
  direction: LinkDirection;
  at: CampusPoint;
  palette: MapPalette;
}) {
  const width = LINK_WIDTH[kind];
  return (
    <G transform={`translate(${x - width / 2} ${y})`}>
      <Rect
        x={0} y={-12} width={width} height={24} rx={12}
        fill={palette.hollow} stroke={palette.accent} strokeOpacity={0.6} strokeWidth={1}
      />
      <G transform="translate(15 0)">
        <Path
          d={ARROWS[direction]} stroke={palette.accent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none"
        />
      </G>
      <SvgText x={26} y={4.3} fontFamily={MAP_FONT} fontSize={12.5} fill={palette.text}>{kind}</SvgText>
    </G>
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
