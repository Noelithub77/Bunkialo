import { FloorStack } from "@/components/campus-map/floor-stack";
import { FloorView } from "@/components/campus-map/floor-view";
import { FreeRooms } from "@/components/campus-map/free-rooms";
import { NearbeCredit } from "@/components/campus-map/nearbe-credit";
import { mapFont } from "@/components/campus-map/map-font";
import { PlacePicker } from "@/components/campus-map/place-picker";
import { RoomBar } from "@/components/campus-map/room-bar";
import { RouteCard, type RouteEnd } from "@/components/campus-map/route-card";
import { Container } from "@/components/ui/container";
import { Colors } from "@/constants/theme";
import { buildings, floors } from "@/data/campus-map";
import { faculties } from "@/data/faculty";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useTimetableStore } from "@/stores/timetable-store";
import type { CampusBuildingId, CampusFloorId, CampusPlace } from "@/types";
import { campusRooms, classPlace, facultyPlaces, placeFromRoom, placesFromText, teacherIds } from "@/utils/campus-map/places";
import { buildingFloors, findRoute, stackFloors } from "@/utils/campus-map/route";
import { haptic } from "@/utils/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFonts } from "expo-font";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { BackHandler, Platform, Pressable, ScrollView, Text, View } from "react-native";

const BUILDING_IDS = ["old", "new", "admin"] as const satisfies readonly CampusBuildingId[];
const NOWHERE: string[] = [];

function requestedPlace(facultyId?: string, room?: string): CampusPlace | null {
  const faculty = faculties.find(({ id }) => id === facultyId);
  const places = faculty ? facultyPlaces(faculty) : placesFromText(room ?? "");
  return places.find(({ tag }) => tag === room) ?? places[0] ?? null;
}

const floorOf = (place: CampusPlace | null) => campusRooms.get(place?.roomIds[0] ?? "")?.floor;

export default function CampusMapScreen() {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const params = useLocalSearchParams<{ faculty?: string; room?: string }>();
  // Text falls back to the system font if this fails, so the map never waits for it.
  useFonts(mapFont);

  const slots = useTimetableStore((state) => state.slots);
  // Undefined follows the timetable, which can finish loading after the map opens.
  const [chosenFrom, setChosenFrom] = useState<CampusPlace | null | undefined>(undefined);
  const [to, setTo] = useState(() => requestedPlace(params.faculty, params.room));
  const [building, setBuilding] = useState<CampusBuildingId | null>(null);
  const [openFloor, setOpenFloor] = useState<CampusFloorId | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<RouteEnd | null>(null);

  const suggested = useMemo(() => classPlace(slots), [slots]);
  const teachers = useMemo(() => teacherIds(slots), [slots]);
  // The class you are in can be the destination, so it cannot also be the start.
  const start = suggested && suggested.place.id !== to?.id ? suggested.place : null;
  const from = chosenFrom === undefined ? start : chosenFrom;
  const fromLabel = suggested && from?.id === suggested.place.id ? suggested.moment : null;

  const route = useMemo(() => (from && to ? findRoute(from.roomIds, to.roomIds) : null), [from, to]);
  const shownBuilding = building ?? floors[floorOf(to) ?? floorOf(from) ?? "AA"].building;
  const stack = useMemo(
    () => (route ? stackFloors(route) : buildingFloors(shownBuilding)),
    [route, shownBuilding],
  );
  const starts = useMemo(() => (route ? [route.fromRoom] : from?.roomIds ?? NOWHERE), [from, route]);
  const goals = useMemo(() => (route ? [route.toRoom] : to?.roomIds ?? NOWHERE), [route, to]);
  // The tags on the map carry the same names as the card above it.
  const names = { startName: fromLabel ?? from?.title ?? "", goalName: to?.title ?? "" };
  const room = selected ? campusRooms.get(selected) : undefined;
  // Tabs follow the walk, so they read as steps when a route is shown.
  const tabs = route ? [...new Set(route.legs.map(({ floor }) => floor))] : [...stack].reverse();

  const showFloor = (id: CampusFloorId | null) => {
    setSelected(null);
    setOpenFloor(id);
  };

  useEffect(() => {
    if (!openFloor || Platform.OS === "web") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setSelected(null);
      setOpenFloor(null);
      return true;
    });
    return () => subscription.remove();
  }, [openFloor]);

  const setEnd = (end: RouteEnd, place: CampusPlace) => {
    haptic("selection");
    if (end === "from") setChosenFrom(place);
    else setTo(place);
    setEditing(null);
    setBuilding(null);
    showFloor(null);
  };

  return (
    <Container>
      <View className="flex-row items-center gap-3 px-4 pb-2 pt-4">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={openFloor ? "Back to all floors" : "Back"}
          hitSlop={8}
          onPress={() => {
            if (openFloor) showFloor(null);
            else if (router.canGoBack()) router.back();
            else router.replace("/");
          }}
          className="h-10 w-10 items-center justify-center rounded-full active:opacity-60"
          style={{ backgroundColor: theme.backgroundSecondary }}
        >
          <Ionicons name="arrow-back" size={20} color={theme.text} />
        </Pressable>
        <Text className="text-[22px] font-bold tracking-tight" style={{ color: theme.text }}>
          {openFloor ? `${buildings[floors[openFloor].building]}, ${floors[openFloor].level.toLowerCase()}` : "Campus map"}
        </Text>
      </View>

      <RouteCard
        from={from}
        fromLabel={fromLabel}
        to={to}
        onEdit={setEditing}
        onSwap={() => {
          haptic("selection");
          setChosenFrom(to);
          setTo(from);
          setBuilding(null);
          showFloor(null);
        }}
      />

      {to || openFloor ? null : <FreeRooms from={from} onPick={(place) => setEnd("to", place)} />}

      <View className="flex-1 pt-2">
        {openFloor ? (
          <FloorView
            id={openFloor} route={route} starts={starts} goals={goals} {...names} selected={selected} onSelect={setSelected}
          />
        ) : (
          <View className="flex-1 px-3">
            <FloorStack ids={stack} route={route} starts={starts} goals={goals} {...names} onOpen={showFloor} />
          </View>
        )}
      </View>

      {room ? (
        <RoomBar
          room={room}
          onUse={(end) => {
            const place = placeFromRoom(room.id);
            if (place) setEnd(end, place);
          }}
        />
      ) : null}

      <View className="gap-3 pb-3 pt-3">
        {!route && !openFloor ? (
          <View className="flex-row justify-center gap-1.5">
            {BUILDING_IDS.map((id) => (
              <Tab key={id} label={buildings[id]} active={id === shownBuilding} onPress={() => setBuilding(id)} />
            ))}
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", gap: 6, paddingHorizontal: 16 }}>
            {tabs.map((id) => (
              <Tab key={id} label={floors[id].code} active={id === openFloor} onPress={() => showFloor(id === openFloor ? null : id)} />
            ))}
          </ScrollView>
        )}
        <NearbeCredit />
      </View>

      {editing ? (
        <PlacePicker
          end={editing}
          teachers={teachers}
          suggestion={editing === "from" && suggested
            ? { id: "class", title: suggested.moment, places: [suggested.place], kind: "class" }
            : null}
          onPick={(place) => setEnd(editing, place)}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </Container>
  );
}

function Tab({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      className="h-10 items-center justify-center rounded-2xl px-4 active:opacity-60"
      style={{ backgroundColor: active ? (dark ? "#1D1D20" : Colors.gray[200]) : "transparent" }}
    >
      <Text className="text-[14px] font-semibold" style={{ color: active ? theme.text : theme.textSecondary }}>{label}</Text>
    </Pressable>
  );
}
