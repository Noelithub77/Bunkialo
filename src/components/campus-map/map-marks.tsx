import { appFont } from "@/components/ui/text";
import type { CampusFloor, CampusLinkKind, CampusPoint } from "@/types";
import { boxCorners, roundedPolygon, type Projection } from "@/utils/campus-map/drawing";
import { TAG_FONT, type PlacedTag, type Rail } from "@/utils/campus-map/layout";
import { Circle, G, Path, Rect, Text as SvgText } from "react-native-svg";
import { MAP_FONT, type BlockColors, type MapPalette } from "./palette";

function NameTag({ tag: { name, at: [x, y], width, center, lift }, colors, scale, palette }: {
  tag: PlacedTag;
  colors: BlockColors;
  scale: number;
  palette: MapPalette;
}) {
  const left = center - width / 2;
  const right = center + width / 2;
  const tail = Math.min(right - 14, Math.max(left + 14, 0));
  const base = -7 - lift;
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path
        d={`M0 0L${tail - 5} ${base}H${left + 9}a9 9 0 0 1-9-9v-2a9 9 0 0 1 9-9H${right - 9}a9 9 0 0 1 9 9v2a9 9 0 0 1-9 9H${tail + 5}Z`}
        fill={colors.top} stroke={palette.hollow} strokeWidth={1.6} strokeLinejoin="round"
      />
      <SvgText x={center} y={base - 5.9} textAnchor="middle" fontSize={TAG_FONT} {...appFont} fontWeight="700" fill={colors.ink}>{name}</SvgText>
    </G>
  );
}

/** Names both ends of the walk, as placed by `placeTags`. */
export function RouteEnds({ start, end, scale = 1, palette }: {
  start: PlacedTag | null;
  end: PlacedTag | null;
  scale?: number;
  palette: MapPalette;
}) {
  return (
    <>
      {start ? <NameTag tag={start} colors={palette.start} scale={scale} palette={palette} /> : null}
      {end ? <NameTag tag={end} colors={palette.goal} scale={scale} palette={palette} /> : null}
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

/** Names a building once, with a stop and a name for each floor. */
export function BuildingRail({ rail: { building, side, x, top, bottom }, name, stops, palette }: {
  rail: Rail;
  name: string;
  stops: { id: string; y: number; level: string }[];
  palette: MapPalette;
}) {
  const left = side === "left";
  const color = palette.buildings[building];
  const middle = (top + bottom) / 2;
  const nameX = left ? x - 7 : x + 19;
  return (
    <G>
      <Path d={`M${x} ${top}V${bottom}`} stroke={color} strokeOpacity={0.8} strokeWidth={2.2} strokeLinecap="round" />
      <SvgText
        x={nameX} y={middle} transform={`rotate(-90 ${nameX} ${middle})`}
        textAnchor="middle" fontFamily={MAP_FONT} fontSize={17} fill={color}
      >
        {name}
      </SvgText>
      {stops.map(({ id, y, level }) => (
        <G key={id}>
          <Circle cx={x} cy={y} r={4.5} fill={color} stroke={palette.hollow} strokeWidth={2} />
          <SvgText
            x={left ? x + 12 : x - 12} y={y + 4.8} textAnchor={left ? "start" : "end"}
            fontSize={13.5} {...appFont} fontWeight="700" fill={palette.text}
          >
            {level}
          </SvgText>
        </G>
      ))}
    </G>
  );
}

/** Where the walk changes floors. */
export function MapDot({ at: [x, y], radius, palette }: { at: CampusPoint; radius: number; palette: MapPalette }) {
  return (
    <Circle cx={x} cy={y} r={radius} fill={palette.hollow} stroke={palette.accent} strokeWidth={radius / 2} />
  );
}

/** The floor plate and its gardens, outlined in its building's colour when asked. */
export function FloorSlab({ floor, project, thickness, radius, outlined = false, palette }: {
  floor: CampusFloor;
  project: Projection;
  thickness: number;
  radius: number;
  outlined?: boolean;
  palette: MapPalette;
}) {
  return (
    <>
      <Path d={roundedPolygon(floor.walls.map(([x, y]) => project(x, y, -thickness)), radius)} fill={palette.slabSide} />
      <Path
        d={roundedPolygon(floor.walls.map(([x, y]) => project(x, y)), radius)}
        fill={palette.slab}
        stroke={outlined ? palette.buildings[floor.building] : palette.slabEdge} strokeWidth={outlined ? 1.5 : 1}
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
