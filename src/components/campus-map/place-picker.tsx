import { Container } from "@/components/ui/container";
import { SearchInput } from "@/components/ui/search-input";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { CampusPlace } from "@/types";
import { searchEntries, type CampusSearchEntry } from "@/utils/campus-map/places";
import Ionicons from "@expo/vector-icons/Ionicons";
import Fuse from "fuse.js";
import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { KeyboardAwareScrollView, KeyboardProvider } from "react-native-keyboard-controller";
import { mapPalette } from "./palette";
import type { RouteEnd } from "./route-card";

type Item = { type: "heading"; id: string; title: string } | { type: "entry"; id: string; entry: CampusSearchEntry };

let fuse: Fuse<CampusSearchEntry> | null = null;

function search(query: string): CampusSearchEntry[] {
  if (!fuse) {
    const { professors, rooms } = searchEntries();
    fuse = new Fuse([...professors, ...rooms], {
      keys: [
        { name: "title", weight: 2 },
        // "AA 116", "AA116" and "116" should all find the same cabin.
        { name: "codes", weight: 2, getFn: ({ places }) => places.flatMap(({ tag }) => [tag, tag.replace(/\s/g, "")]) },
      ],
      threshold: 0.3,
      ignoreLocation: true,
    });
  }
  return fuse.search(query.replace(/-/g, " "), { limit: 40 }).map(({ item }) => item);
}

function EntryRow({ entry, onPick }: { entry: CampusSearchEntry; onPick: (place: CampusPlace) => void }) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const colors = mapPalette(dark).blocks[entry.kind];
  const tags = entry.places.filter((place) => place.tag !== entry.title);
  return (
    <View className="flex-row items-center gap-2 px-5">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${entry.title}, ${entry.places[0].tag}`}
        onPress={() => onPick(entry.places[0])}
        className="min-h-14 flex-1 flex-row items-center gap-3 active:opacity-60"
      >
        <View className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: colors.top, borderColor: colors.edge, borderWidth: 1 }} />
        <Text className="flex-1 text-[15.5px]" numberOfLines={1} style={{ color: theme.text }}>{entry.title}</Text>
      </Pressable>
      {tags.map((place) => (
        <Pressable
          key={place.id}
          accessibilityRole="button"
          accessibilityLabel={`${entry.title} in ${place.tag}`}
          hitSlop={{ top: 10, bottom: 10 }}
          onPress={() => onPick(place)}
          className="rounded-[10px] px-2.5 py-1.5 active:opacity-60"
          style={{ backgroundColor: colors.front }}
        >
          <Text className="text-[12.5px] font-semibold" style={{ color: colors.ink }}>{place.tag}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function PlacePicker({ end, teachers, suggestion, onPick, onClose }: {
  end: RouteEnd;
  teachers: ReadonlySet<string>;
  /** The student's own class, offered first when choosing a start. */
  suggestion: CampusSearchEntry | null;
  onPick: (place: CampusPlace) => void;
  onClose: () => void;
}) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const [query, setQuery] = useState("");

  const items = useMemo((): Item[] => {
    const group = (id: string, title: string, entries: CampusSearchEntry[]): Item[] =>
      entries.length
        ? [{ type: "heading", id, title }, ...entries.map((entry) => ({ type: "entry" as const, id: `${id}:${entry.id}`, entry }))]
        : [];
    if (query.trim()) return group("results", "Results", search(query.trim()));
    const { professors, rooms } = searchEntries();
    return [
      ...group("class", "From your timetable", suggestion ? [suggestion] : []),
      ...group("teachers", "Your professors", professors.filter(({ id }) => teachers.has(id))),
      ...group("professors", "Professors", professors.filter(({ id }) => !teachers.has(id))),
      ...group("rooms", "Rooms and labs", rooms.filter(({ kind }) => kind !== "washroom")),
      ...group("washrooms", "Washrooms", rooms.filter(({ kind }) => kind === "washroom")),
    ];
  }, [query, suggestion, teachers]);

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardProvider>
        <Container>
          <View className="flex-row items-center gap-3 px-5 pb-3 pt-4">
            <Pressable
              accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={onClose}
              className="h-10 w-10 items-center justify-center rounded-full active:opacity-60"
              style={{ backgroundColor: theme.backgroundSecondary }}
            >
              <Ionicons name="arrow-back" size={20} color={theme.text} />
            </Pressable>
            <Text className="text-[22px] font-bold" style={{ color: theme.text }}>
              {end === "to" ? "Where to?" : "Where are you?"}
            </Text>
          </View>
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            renderScrollComponent={(props) => <KeyboardAwareScrollView {...props} bottomOffset={24} />}
            contentContainerStyle={{ paddingBottom: 32 }}
            initialNumToRender={14}
            stickyHeaderIndices={[0]}
            ListHeaderComponent={
              <View className="px-4 pb-2" style={{ backgroundColor: theme.background }}>
                <SearchInput
                  autoFocus={end === "to"}
                  value={query}
                  onChangeText={setQuery}
                  onClear={() => setQuery("")}
                  placeholder="Professor, room or lab"
                  autoCorrect={false}
                  returnKeyType="search"
                />
              </View>
            }
            ListEmptyComponent={
              <Text className="px-5 py-8 text-center text-[14px]" style={{ color: theme.textSecondary }}>
                Nothing on the map matches that
              </Text>
            }
            renderItem={({ item }) => item.type === "heading"
              ? <Text className="px-5 pb-1 pt-4 text-[13px] font-semibold" style={{ color: theme.textSecondary }}>{item.title}</Text>
              : <EntryRow entry={item.entry} onPick={onPick} />}
          />
        </Container>
      </KeyboardProvider>
    </Modal>
  );
}
