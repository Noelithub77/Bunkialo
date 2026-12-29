import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { CampusRoom } from "@/types";
import { peopleInRoom, placeFromRoom } from "@/utils/campus-map/places";
import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import type { RouteEnd } from "./route-card";

const KIND_NAMES: Partial<Record<CampusRoom["kind"], string>> = {
  washroom: "Washroom", stairs: "Stairs", lift: "Lift", water: "Drinking water", exit: "Exit",
};

/** Details of a tapped room, with both ways to use it in a route. */
export function RoomBar({ room, onUse }: { room: CampusRoom; onUse: (end: RouteEnd) => void }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const people = peopleInRoom(room.id);
  const place = placeFromRoom(room.id);
  const title = room.name || (room.kind === "cabin" ? place?.tag : KIND_NAMES[room.kind] ?? place?.tag);
  return (
    <View className="mx-4 gap-3 rounded-3xl border p-4" style={{ backgroundColor: theme.sheet, borderColor: theme.sheetBorder }}>
      <View className="flex-row items-center justify-between gap-3">
        <Text className="shrink text-[16px] font-semibold" style={{ color: theme.text }}>{title}</Text>
        {place && place.tag !== title ? (
          <Text className="text-[14px] font-semibold" style={{ color: theme.textSecondary }}>{place.tag}</Text>
        ) : null}
      </View>
      {people.length ? (
        <View className="flex-row flex-wrap gap-1.5">
          {people.map((faculty) => (
            <Pressable
              key={faculty.id}
              accessibilityRole="link"
              accessibilityLabel={`Open ${faculty.name}’s profile`}
              onPress={() => router.push({ pathname: "/faculty/[id]", params: { id: faculty.id } })}
              className="rounded-full border px-3 py-1.5 active:opacity-60"
              style={{ borderColor: theme.border }}
            >
              <Text className="text-[13px]" style={{ color: theme.text }}>{faculty.name}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View className="flex-row gap-2">
        <Pressable
          accessibilityRole="button" onPress={() => onUse("from")}
          className="h-11 flex-1 items-center justify-center rounded-full border active:opacity-60"
          style={{ borderColor: theme.border }}
        >
          <Text className="text-[14px] font-semibold" style={{ color: theme.text }}>I’m here</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button" onPress={() => onUse("to")}
          className="h-11 flex-1 items-center justify-center rounded-full active:opacity-70"
          style={{ backgroundColor: theme.amberSoft }}
        >
          <Text className="text-[14px] font-semibold" style={{ color: theme.onAmber }}>Go here</Text>
        </Pressable>
      </View>
    </View>
  );
}
