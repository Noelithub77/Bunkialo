import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { LeaveTrip } from "@/types";
import { dayLabel, timeLabel } from "@/utils/leave";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/text";
import Svg, { Line } from "react-native-svg";

export function useTicketColors() {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  return {
    theme, dark,
    line: dark ? "#3A3A3A" : "#D9CFBF",
    good: theme.goodInk,
    goodLine: dark ? "#35695F" : "#8CC5BD",
    bad: dark ? "#F87171" : "#B91C1C",
    badLine: dark ? "#7A3030" : "#E3A3A3",
  };
}

const NOTCH = 16;

/** Half a circle cut out of a ticket's edge, drawn in the colour behind it. */
export function Notch({ edge, line, behind, offset }: {
  edge: "left" | "right" | "top" | "bottom"; line: string; behind: string; offset?: number;
}) {
  const vertical = edge === "top" || edge === "bottom";
  const half = NOTCH / 2 + 1;
  return (
    <View
      pointerEvents="none"
      className="absolute overflow-hidden"
      style={{
        [edge]: -1, width: vertical ? NOTCH : half, height: vertical ? half : NOTCH,
        ...(vertical ? { right: offset } : { top: offset ?? -NOTCH / 2 }),
      }}
    >
      <View
        className="absolute rounded-full border"
        style={{ [edge]: -NOTCH / 2, width: NOTCH, height: NOTCH, borderColor: line, backgroundColor: behind }}
      />
    </View>
  );
}

/** A dashed line. It fills its parent, so the parent decides how long it is. */
export function Dashes({ vertical = false, color }: { vertical?: boolean; color: string }) {
  return (
    <Svg width={vertical ? 2 : "100%"} height={vertical ? "100%" : 2} pointerEvents="none" style={{ position: "absolute" }}>
      <Line
        x1={vertical ? 1 : 0} y1={vertical ? 0 : 1} x2={vertical ? 1 : "100%"} y2={vertical ? "100%" : 1}
        stroke={color} strokeWidth={1.5} strokeDasharray="5 4"
      />
    </Svg>
  );
}

export function Tear({ line, behind }: { line: string; behind: string }) {
  return (
    <View className="h-0.5">
      <View className="mx-3.5 h-0.5"><Dashes color={line} /></View>
      <Notch edge="left" line={line} behind={behind} offset={1 - NOTCH / 2} />
      <Notch edge="right" line={line} behind={behind} offset={1 - NOTCH / 2} />
    </View>
  );
}

/** A paper ticket: its parts are split by dashed tear lines. `behind` is the colour of the page it lies on. */
export function Ticket({ parts, line, behind }: { parts: ReactNode[]; line: string; behind: string }) {
  return (
    <View className="rounded-[22px] border" style={{ borderColor: line, backgroundColor: behind }}>
      {parts.map((part, index) => (
        <View key={index}>
          {index > 0 && <Tear line={line} behind={behind} />}
          {part}
        </View>
      ))}
    </View>
  );
}

function End({ label, time, right = false }: { label: string; time: number; right?: boolean }) {
  const { theme } = useTicketColors();
  return (
    <View className={right ? "items-end" : "items-start"}>
      <Text className="text-[13px]" style={{ color: theme.textSecondary }}>{label}</Text>
      <Text className="text-[24px] font-bold leading-7 tracking-tight" style={{ color: theme.text }}>{dayLabel(time)}</Text>
      <Text className="mt-0.5 text-[16px] font-bold" style={{ color: theme.amberInk }}>{timeLabel(time)}</Text>
    </View>
  );
}

/** Both ends of the trip, with one short fact between them. */
export function TripHeader({ trip, note, noteColor }: { trip: LeaveTrip; note: string; noteColor?: string }) {
  const { theme } = useTicketColors();
  return (
    <View className="flex-row items-center px-4 pb-4 pt-4">
      <End label="Leave" time={trip.exitAt} />
      <View className="flex-1 items-center gap-1 px-1">
        <Ionicons name="arrow-forward" size={20} color={theme.amberInk} />
        <Text className="text-center text-[13px]" style={{ color: noteColor ?? theme.textSecondary }}>{note}</Text>
      </View>
      <End label="Back" time={trip.returnAt} right />
    </View>
  );
}

