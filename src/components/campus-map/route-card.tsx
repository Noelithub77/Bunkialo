import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { CampusPlace } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { mapPalette } from "./palette";

export type RouteEnd = "from" | "to";

function Row({ end, title, tag, filled, onPress }: {
  end: RouteEnd;
  title: string;
  tag: string | null;
  filled: boolean;
  onPress: () => void;
}) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const goal = end === "to";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${goal ? "To" : "From"} ${title}${tag ? `, ${tag}` : ""}`}
      accessibilityHint="Opens search"
      onPress={onPress}
      className="h-10 flex-row items-center justify-between gap-3 active:opacity-60"
    >
      <Text
        numberOfLines={1}
        className={`shrink text-[15px] ${goal && filled ? "font-semibold" : ""}`}
        style={{ color: goal && filled ? theme.text : theme.textSecondary }}
      >
        {title}
      </Text>
      {tag ? (
        <Text className="text-[15px] font-semibold" style={{ color: goal ? theme.amberInk : theme.text }}>{tag}</Text>
      ) : null}
    </Pressable>
  );
}

export function RouteCard({ from, fromLabel, to, onEdit, onSwap }: {
  from: CampusPlace | null;
  /** Names the start when it came from the timetable, such as "Your class". */
  fromLabel: string | null;
  to: CampusPlace | null;
  onEdit: (end: RouteEnd) => void;
  onSwap: () => void;
}) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const { accent, start } = mapPalette(dark);
  const row = (place: CampusPlace | null, label: string | null, empty: string) => {
    const title = label ?? place?.title ?? empty;
    return { title, tag: place && place.tag !== title ? place.tag : null, filled: Boolean(place) };
  };

  return (
    <View className="flex-row items-center gap-3.5 px-5">
      <View className="items-center self-stretch py-[15px]">
        <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: from ? start.top : theme.border }} />
        <View className="my-1 w-px flex-1" style={{ backgroundColor: theme.border }} />
        <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: to ? accent : theme.border }} />
      </View>
      <View className="flex-1">
        <Row end="from" {...row(from, fromLabel, "Where are you?")} onPress={() => onEdit("from")} />
        <Row end="to" {...row(to, null, "Where to?")} onPress={() => onEdit("to")} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Swap start and destination"
        disabled={!from && !to}
        onPress={onSwap}
        className="h-11 w-11 items-center justify-center rounded-2xl border active:opacity-60"
        style={{ borderColor: theme.border }}
      >
        <Ionicons name="swap-vertical" size={19} color={theme.textSecondary} />
      </Pressable>
    </View>
  );
}
