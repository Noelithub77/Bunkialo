import { Colors } from "@/constants/theme";
import type { CampusBuildingId, CampusRoomKind } from "@/types";

export type BlockColors = { top: string; left: string; front: string; right: string; edge: string; ink: string };

const HUES = { cabin: "#F0A08F", class: "#86CDB6", lab: "#AE9CF0", office: "#8DB8EE", food: "#E8A7C8" };

function mix(from: string, to: string, amount: number) {
  const channel = (hex: string, at: number) => Number.parseInt(hex.slice(at, at + 2), 16);
  return `#${[1, 3, 5].map((at) => {
    const start = channel(from, at);
    return Math.round(start + (channel(to, at) - start) * amount).toString(16).padStart(2, "0");
  }).join("")}`;
}

const darkBlock = (hue: string): BlockColors => {
  const top = mix(hue, "#08080C", 0.5);
  return {
    top, front: mix(hue, "#08080C", 0.71), left: mix(hue, "#08080C", 0.8), right: mix(hue, "#08080C", 0.8),
    edge: mix(top, "#FFFFFF", 0.22), ink: mix(hue, "#FFFFFF", 0.5),
  };
};

const lightBlock = (hue: string): BlockColors => ({
  top: mix(hue, "#FFFFFF", 0.5), front: mix(hue, "#FFFFFF", 0.1), left: mix(hue, "#4A4450", 0.18),
  right: mix(hue, "#4A4450", 0.18), edge: mix(hue, "#FFFFFF", 0.75), ink: mix(hue, "#17131C", 0.72),
});

function buildPalette(dark: boolean) {
  const paint = dark ? darkBlock : lightBlock;
  const quiet: BlockColors = dark
    ? { top: "#2B2B31", front: "#1C1C21", left: "#151519", right: "#151519", edge: "#46464E", ink: "#8E8E97" }
    : { top: "#EFEDF2", front: "#D5D2DA", left: "#C6C2CC", right: "#C6C2CC", edge: "#FFFFFF", ink: "#6C6874" };
  const blocks: Record<CampusRoomKind, BlockColors> = {
    cabin: paint(HUES.cabin), class: paint(HUES.class), lab: paint(HUES.lab), office: paint(HUES.office),
    food: paint(HUES.food), washroom: quiet, stairs: quiet, lift: quiet, water: quiet, exit: quiet, pond: quiet, open: quiet,
  };
  const buildings: Record<CampusBuildingId, string> = dark
    ? { new: "#8FE3B8", old: "#B9A8FF", admin: "#8CC8F0" }
    : { new: "#1F8A5B", old: "#6B55C9", admin: "#2C7DB0" };
  const theme = dark ? Colors.dark : Colors.light;
  return {
    blocks,
    buildings,
    accent: dark ? "#FFB930" : "#F29A00",
    accentInk: theme.amberInk,
    goal: { top: "#FFB930", front: "#C4850F", left: "#94620A", right: "#94620A", edge: "#FFD98A", ink: "#1A1100" },
    start: dark
      ? { top: "#F4F2EE", front: "#B2B0AC", left: "#8B8985", right: "#8B8985", edge: "#FFFFFF", ink: "#151515" }
      : { top: "#3A363F", front: "#26232B", left: "#1B181F", right: "#1B181F", edge: "#5A5560", ink: "#FFFFFF" },
    slab: dark ? "#131219" : "#F8F6FA",
    slabSide: dark ? "#211F2A" : "#DEDAE4",
    slabEdge: dark ? "#4A4658" : "#CDC8D6",
    yard: dark ? "#17291F" : "#DDEEE2",
    hollow: dark ? "#000000" : "#FFFFFF",
    text: theme.text,
    muted: dark ? "#8F8E93" : "#6F6B76",
  };
}

export type MapPalette = ReturnType<typeof buildPalette>;

const palettes = { dark: buildPalette(true), light: buildPalette(false) };

export const mapPalette = (dark: boolean): MapPalette => (dark ? palettes.dark : palettes.light);

export const MAP_FONT = "ShantellSansBold";
export const mapFont = { [MAP_FONT]: require("../../../assets/fonts/ShantellSans-Bold.ttf") };

/** Service rooms stay low so cabins and classrooms stand out. */
export function roomHeight(kind: CampusRoomKind, full: number) {
  if (kind === "pond" || kind === "open") return 0;
  return kind in HUES ? full : full / 2;
}
