import { PopupSheet } from "@/components/ui/popup-sheet";
import { FacultyCard } from "@/components/faculty/faculty-card";
import { Container } from "@/components/ui/container";
import { SearchInput } from "@/components/ui/search-input";
import { Colors } from "@/constants/theme";
import { hostelGroups } from "@/data/hostels";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { haptic } from "@/utils/haptics";
import {
  searchFacultyWithMatches,
  useFacultyStore,
} from "@/stores/faculty-store";
import { useHostelPreferenceStore } from "@/stores/hostel-preference-store";
import { usePortalContactsStore } from "@/stores/portal-contacts-store";
import type { Faculty } from "@/types";
import { facultyOf } from "@/utils/portal-contacts";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  FlatList,
  Keyboard,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { Text } from "@/components/ui/text";

function HostelNames({ name }: { name: string }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <View className="flex-1 flex-row flex-wrap gap-1.5">
      {name.split("|").map((part) => (
        <View key={part} className="max-w-full rounded-full border px-2.5 py-1.5" style={{ backgroundColor: theme.sheet, borderColor: theme.sheetBorder }}>
          <Text className="text-sm font-medium" style={{ color: theme.text }}>{part.trim()}</Text>
        </View>
      ))}
    </View>
  );
}

export default function FacultyScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const {
    faculties,
    recentSearches,
    loadFaculty,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
  } = useFacultyStore();
  const { selectedHostelId, selectHostel, hasHydrated } =
    useHostelPreferenceStore();
  const selectedHostel =
    hostelGroups.find((hostel) => hostel.id === selectedHostelId) ||
    hostelGroups.find((hostel) => hostel.id === "manimala")!;
  const contacts = usePortalContactsStore((state) => state.contacts);
  const advisor = contacts?.advisor ? facultyOf(contacts.advisor, faculties) : null;
  useFocusEffect(useCallback(() => void usePortalContactsStore.getState().load(), []));
  const [hostelMenuOpen, setHostelMenuOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const searchBlurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (searchBlurTimer.current) clearTimeout(searchBlurTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (faculties.length === 0) loadFaculty();
  }, [faculties.length, loadFaculty]);

  // instant search - no debounce needed for 136 items
  const searchResults = useMemo(() => {
    return searchFacultyWithMatches(searchQuery);
  }, [searchQuery]);
  const searchMatchMap = useMemo(() => {
    return new Map(
      searchResults.map((result) => [result.faculty.id, result.matchedFields]),
    );
  }, [searchResults]);

  const wardens = useMemo(() => {
    return selectedHostel.wardenIds
      .map((id) => faculties.find((faculty) => faculty.id === id))
      .filter((faculty): faculty is Faculty => Boolean(faculty));
  }, [faculties, selectedHostel]);

  const handleFacultyPress = useCallback(
    (faculty: Faculty) => {
      if (searchQuery.trim()) addRecentSearch(searchQuery.trim());
      Keyboard.dismiss();
      router.push({ pathname: "/faculty/[id]", params: { id: faculty.id } });
    },
    [searchQuery, addRecentSearch],
  );

  const handleRecentSearchPress = useCallback((query: string) => {
    setSearchQuery(query);
    inputRef.current?.focus();
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchQuery("");
    inputRef.current?.focus();
  }, []);

  const endEditing = useCallback(() => {
    inputRef.current?.blur();
    if (searchBlurTimer.current) clearTimeout(searchBlurTimer.current);
    setIsSearchFocused(false);
  }, []);

  const closeSearch = useCallback(() => {
    endEditing();
    setSearchQuery("");
  }, [endEditing]);

  const isSearching = searchQuery.trim().length > 0;
  const showRecentSearches =
    isSearchFocused && !isSearching && recentSearches.length > 0;
  const searchActive = isSearchFocused || searchQuery.length > 0;
  useFocusEffect(useCallback(() => {
    if (process.env.EXPO_OS !== "android" || !searchActive) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      closeSearch();
      return true;
    });
    // Android can dismiss the keyboard while keeping the input focused.
    const hide = Keyboard.addListener("keyboardDidHide", endEditing);
    return () => {
      back.remove();
      hide.remove();
    };
  }, [closeSearch, endEditing, searchActive]));

  const hasSearchEntry = useRef(false);
  useFocusEffect(useCallback(() => {
    if (process.env.EXPO_OS !== "web") return;

    const history = window.history;
    const state: unknown = history.state;
    const entry = typeof state === "object" && state !== null ? state : {};
    const isSearchEntry = "facultySearch" in entry && entry.facultySearch === true;
    if (!searchActive) {
      if (hasSearchEntry.current && isSearchEntry) history.back();
      hasSearchEntry.current = false;
      return;
    }
    // Preserve the router's entry ID and keep the search text out of the URL.
    if (!isSearchEntry) history.pushState({ ...entry, facultySearch: true }, "");
    hasSearchEntry.current = true;
    const onBack = () => {
      hasSearchEntry.current = false;
      closeSearch();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.isComposing) closeSearch();
    };
    window.addEventListener("popstate", onBack);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("popstate", onBack);
      window.removeEventListener("keydown", onKey);
    };
  }, [closeSearch, searchActive]));

  const displayData = isSearching
    ? searchResults.map((result) => result.faculty)
    : wardens;

  const renderItem = useCallback(
    ({ item }: { item: Faculty }) => (
      <FacultyCard
        faculty={item}
        onPress={() => handleFacultyPress(item)}
        matchedFields={isSearching ? searchMatchMap.get(item.id) : undefined}
        role={
          isSearching
            ? undefined
            : item.hostelRoles?.find(
                (entry) => entry.hostelId === selectedHostel.id,
              )?.role
        }
      />
    ),
    [handleFacultyPress, isSearching, searchMatchMap, selectedHostel.id],
  );

  const keyExtractor = useCallback((item: Faculty) => item.id, []);

  const ItemSeparator = useCallback(() => <View className="h-2" />, []);

  return (
    <Container>
      {/* fixed search header - outside FlatList to prevent keyboard dismiss */}
      <View className="z-20 px-4 pt-4">
        <Text
          className="mb-4 text-[28px] font-bold"
          style={{ color: theme.text }}
        >
          Faculty
        </Text>

        <View className="relative z-30">
          <SearchInput
            ref={inputRef}
            focused={isSearchFocused}
            accessibilityLabel="Search faculty"
            placeholder="Search"
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => {
              if (searchBlurTimer.current)
                clearTimeout(searchBlurTimer.current);
              setIsSearchFocused(true);
              setHostelMenuOpen(false);
            }}
            onBlur={() => {
              if (process.env.EXPO_OS !== "web") {
                setIsSearchFocused(false);
                return;
              }
              // Let the recent-search row receive its click after web focus moves.
              searchBlurTimer.current = setTimeout(
                () => setIsSearchFocused(false),
                150,
              );
            }}
            onSubmitEditing={endEditing}
            returnKeyType="search"
            autoCorrect={false}
            onClear={handleClearSearch}
          />
          {showRecentSearches && (
            <View
              className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border"
              style={{
                backgroundColor: theme.background,
                borderColor: theme.border,
                elevation: 12,
                shadowColor: Colors.black,
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: isDark ? 0.35 : 0.12,
                shadowRadius: 14,
              }}
            >
              <View className="flex-row items-center justify-between pl-4 pr-2">
                <Text
                  className="text-[11px] font-semibold tracking-[0.5px]"
                  style={{ color: theme.textSecondary }}
                >
                  Recent
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear recent searches"
                  className="h-11 w-11 items-center justify-center"
                  onPress={() => {
                    clearRecentSearches();
                    inputRef.current?.focus();
                  }}
                >
                  <Ionicons
                    name="trash-outline"
                    size={16}
                    color={theme.textSecondary}
                  />
                </Pressable>
              </View>
              <ScrollView
                style={{ maxHeight: 224 }}
                keyboardShouldPersistTaps="always"
                nestedScrollEnabled
              >
                {recentSearches.map((query) => (
                  <View
                    key={query}
                    className="flex-row items-center border-t pl-4 pr-2"
                    style={{ borderColor: theme.border }}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Search for ${query}`}
                      className="min-h-12 flex-1 flex-row items-center gap-3 py-3"
                      onPress={() => handleRecentSearchPress(query)}
                    >
                      <Ionicons
                        name="time-outline"
                        size={17}
                        color={theme.textSecondary}
                      />
                      <Text
                        className="flex-1 text-[14px]"
                        numberOfLines={1}
                        style={{ color: theme.text }}
                      >
                        {query}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove recent search ${query}`}
                      className="h-11 w-11 items-center justify-center"
                      onPress={() => {
                        removeRecentSearch(query);
                        inputRef.current?.focus();
                      }}
                    >
                      <Ionicons
                        name="close"
                        size={17}
                        color={theme.textSecondary}
                      />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        {/* section labels */}
        {!isSearching && (
          <View className="mb-3 mt-5">
            <Text className="mb-2 text-base font-semibold" style={{ color: theme.text }}>Wardens</Text>
            <Pressable
              className="min-h-14 flex-row items-center gap-2.5 rounded-3xl border px-3 py-2.5 active:opacity-75"
              style={{ backgroundColor: theme.sheet, borderColor: theme.sheetBorder }}
              accessibilityRole="button"
              accessibilityLabel={`Hostel, ${selectedHostel.name.replaceAll(" | ", ", ")}`}
              accessibilityState={{ expanded: hostelMenuOpen, disabled: !hasHydrated }}
              disabled={!hasHydrated}
              onPress={() => {
                endEditing();
                setHostelMenuOpen(true);
              }}
            >
              <Ionicons name="home-outline" size={20} color={theme.amberInk} />
              <HostelNames name={selectedHostel.name} />
              <Ionicons name="chevron-down" size={18} color={theme.textSecondary} />
            </Pressable>
            {hostelMenuOpen && (
              <PopupSheet title="Choose hostel" icon="home-outline" onClose={() => setHostelMenuOpen(false)}>
                <ScrollView contentContainerClassName="gap-2" accessibilityRole="radiogroup">
                  {hostelGroups.map((hostel) => {
                    const selected = selectedHostel.id === hostel.id;
                    return (
                      <Pressable
                        key={hostel.id}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        className="min-h-14 flex-row items-center gap-2 rounded-2xl border px-2.5 py-3 active:opacity-70"
                        style={{ backgroundColor: theme.sheet, borderColor: selected ? theme.amberInk : "transparent" }}
                        onPress={() => {
                          if (!selected) haptic("selection");
                          selectHostel(hostel.id);
                          setHostelMenuOpen(false);
                        }}
                      >
                        <HostelNames name={hostel.name} />
                        <Ionicons
                          name={selected ? "checkmark-circle" : "ellipse-outline"}
                          size={22}
                          color={selected ? theme.amberInk : theme.textSecondary}
                        />
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </PopupSheet>
            )}
          </View>
        )}

        {isSearching && (
          <View className="mt-6">
            <Text
              className="text-[13px] font-semibold tracking-[0.5px]"
              style={{ color: theme.textSecondary }}
            >
              {searchResults.length} result
              {searchResults.length !== 1 ? "s" : ""} found
            </Text>
          </View>
        )}
      </View>

      {/* results list */}
      <FlatList
        data={displayData}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerClassName="px-4 pb-8"
        ItemSeparatorComponent={ItemSeparator}
        keyboardShouldPersistTaps="always"
        removeClippedSubviews={true}
        initialNumToRender={8}
        maxToRenderPerBatch={10}
        windowSize={7}
        ListFooterComponent={
          !isSearching && advisor ? (
            <View className="mt-6">
              <Text accessibilityRole="header" className="mb-2 text-base font-semibold" style={{ color: theme.text }}>Your FA</Text>
              <FacultyCard faculty={advisor} role={advisor.designation} onPress={() => handleFacultyPress(advisor)} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          isSearching && searchResults.length === 0 ? (
            <View className="items-center gap-4 py-8">
              <Ionicons
                name="search-outline"
                size={48}
                color={theme.textSecondary}
              />
              <Text
                className="text-center text-sm"
                style={{ color: theme.textSecondary }}
              >
                No faculty found for &quot;{searchQuery}&quot;
              </Text>
            </View>
          ) : undefined
        }
      />
    </Container>
  );
}
