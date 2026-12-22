import { DayBar } from "@/components/friends/day-bar";
import { NameSheet } from "@/components/friends/name-sheet";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { DaySelector } from "@/components/timetable/day-selector";
import { RiseCard } from "@/components/ui/card-rise";
import { Container } from "@/components/ui/container";
import { PillButton } from "@/components/ui/pill-button";
import { SheetIconButton } from "@/components/ui/popup-sheet";
import { Colors } from "@/constants/theme";
import { term } from "@/data/timetable";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useMinute } from "@/hooks/use-minute";
import { useAuthStore } from "@/stores/auth-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useFriendsStore } from "@/stores/friends-store";
import { useTimetableStore } from "@/stores/timetable-store";
import type { DayOfWeek } from "@/types";
import { TEACHING_HOURS } from "@/utils/class-days";
import { clockText, nowMinute } from "@/utils/clock";
import {
  busyTimes, FRIENDS_ROUTE, freeTogether, readShared, readSharedText, shareLink, type SharedTimetable, type Span,
} from "@/utils/free-together";
import { haptic } from "@/utils/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Linking, Platform, ScrollView, Share, Text, View } from "react-native";

const spanText = ([start, end]: Span) => `${clockText(start)} to ${clockText(end)}`;
/** Today, or the next class day once today's classes are over. */
const openingDay = (now: Date): DayOfWeek =>
  ([1, 1, 2, 3, 4, 5, 1] as const)[(now.getDay() + (nowMinute(now) >= TEACHING_HOURS.end ? 1 : 0)) % 7];

/** A link opened in a browser by someone who is not signed in there. */
function OpenElsewhere({ shared, data }: { shared: SharedTimetable; data: string }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const path = `${FRIENDS_ROUTE}?d=${encodeURIComponent(data)}`;
  const android = Platform.OS === "web" && /Android/i.test(navigator.userAgent);
  return (
    <Container>
      <View className="mx-auto w-full max-w-sm flex-1 justify-center gap-3 px-6">
        <Text className="mb-4 text-center text-[24px] font-bold leading-[30px]" style={{ color: theme.text }}>
          See when you and {shared.name} are both free
        </Text>
        {android ? <PillButton label="Open Bunkialo" onPress={() => void Linking.openURL(`bunkialo:/${path}`)} /> : null}
        <PillButton
          label="Sign in here" variant={android ? "soft" : "accent"}
          onPress={() => router.replace(`/login?returnTo=${encodeURIComponent(path)}`)}
        />
      </View>
    </Container>
  );
}

export default function FriendsScreen() {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const { d: data } = useLocalSearchParams<{ d?: string }>();
  const signedIn = useAuthStore((state) => state.isLoggedIn);
  const slots = useTimetableStore((state) => state.slots);
  const hidden = useBunkStore((state) => state.hiddenCourses);
  const { friends, myName, setMyName, save, remove } = useFriendsStore();
  const [now] = useMinute();
  const [day, setDay] = useState<DayOfWeek>(() => openingDay(new Date()));
  const [left, setLeft] = useState<string[]>([]);
  const [naming, setNaming] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  const mine = useMemo(() => busyTimes(slots.filter(({ courseId }) => !hidden[courseId])), [slots, hidden]);
  const shared = useMemo(() => (data ? readShared(data) : null), [data]);

  const add = useCallback((friend: SharedTimetable | null) => {
    if (!friend) {
      Toast.show("That is not a Bunkialo link", { type: "error" });
      return;
    }
    if (friend.term !== term.id) {
      Toast.show(`Ask ${friend.name} for a new link`, { type: "error" });
      return;
    }
    save(friend);
    haptic("success");
    Toast.show(`${friend.name} added`, { type: "success" });
  }, [save]);

  useEffect(() => {
    if (!data || !signedIn) return;
    // Saved friends load after launch and would otherwise replace this one.
    const run = () => {
      add(readShared(data));
      router.setParams({ d: undefined });
    };
    if (useFriendsStore.persist.hasHydrated()) run();
    else return useFriendsStore.persist.onFinishHydration(run);
  }, [add, data, signedIn]);

  if (!signedIn) return shared && data ? <OpenElsewhere shared={shared} data={data} /> : null;

  const current = friends.filter((friend) => friend.term === term.id && !left.includes(friend.name));
  const free = current.length ? freeTogether([mine, ...current.map(({ busy }) => busy)], day) : [];
  const today = day === now.getDay();
  const coming = today ? free.filter(([, end]) => end > nowMinute(now)) : free;
  const [next, ...later] = coming;
  const names = current.length === 1 ? `You and ${current[0].name}` : `You and ${current.length} friends`;

  const share = (name: string) => {
    void Share.share({ message: `Add me on Bunkialo to see when we are both free: ${shareLink({ term: term.id, name, busy: mine })}` })
      .catch(() => Toast.show("Could not share your link", { type: "error" }));
  };
  const paste = () => {
    void Clipboard.getStringAsync()
      .then((text) => add(readSharedText(text)))
      .catch(() => Toast.show("Allow clipboard access and try again", { type: "error" }));
  };

  return (
    <Container>
      <View className="mx-auto w-full max-w-xl flex-1 px-4 pb-4 pt-3">
        <View className="flex-row items-center gap-3">
          <SheetIconButton icon="arrow-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
          <Text accessibilityRole="header" className="text-[22px] font-bold tracking-tight" style={{ color: theme.text }}>Free together</Text>
        </View>

        {friends.length === 0 ? (
          <View className="flex-1 items-center justify-center gap-3 px-6">
            <Ionicons name="people-outline" size={44} color={theme.textSecondary} />
            <Text className="text-center text-[17px] font-semibold" style={{ color: theme.text }}>See when you and a friend are both free</Text>
            <Text className="text-center text-sm leading-5" style={{ color: theme.textSecondary }}>Send your link, then open theirs or copy it and tap Add.</Text>
          </View>
        ) : (
          <ScrollView className="flex-1" showsVerticalScrollIndicator={false} contentContainerClassName="gap-5 pb-4 pt-2">
            <DaySelector today={now.getDay()} selectedDay={day} onSelect={setDay} />
            {current.length > 0 ? (
              <View className="min-h-[120px]">
                <RiseCard color={next ? Colors.status.success : null} className="p-4">
                  <Text className="text-[13px] font-medium" style={{ color: theme.textSecondary }}>{names}</Text>
                  <Text className="mt-1.5 text-[26px] font-bold leading-[31px]" style={{ color: theme.text, letterSpacing: -0.5 }}>
                    {!next ? (free.length ? "Nothing left today" : "No free time together") : today && next[0] <= nowMinute(now) ? `Free now, till ${clockText(next[1])}` : spanText(next)}
                  </Text>
                  {later.length > 0 ? (
                    <View className="mt-3 flex-row flex-wrap gap-2">
                      {later.map((span) => (
                        <View key={span[0]} className="rounded-full border px-3 py-1.5" style={{ borderColor: theme.border, backgroundColor: theme.background }}>
                          <Text className="text-[13px] font-medium" style={{ color: theme.text }}>{spanText(span)}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </RiseCard>
              </View>
            ) : null}
            <View className="gap-4">
              <DayBar name="You" busy={mine} day={day} free={free} />
              {friends.map((friend) => (
                <DayBar
                  key={friend.name} name={friend.name} busy={friend.busy} day={day} free={free}
                  included={!left.includes(friend.name)} outdated={friend.term !== term.id}
                  onToggle={() => {
                    haptic("selection");
                    setLeft((out) => (out.includes(friend.name) ? out.filter((name) => name !== friend.name) : [...out, friend.name]));
                  }}
                  onRemove={() => setRemoving(friend.name)}
                />
              ))}
              <View className="mr-10 flex-row justify-between">
                {["9 am", "1 pm", "5:30 pm"].map((time) => (
                  <Text key={time} className="text-[12px]" style={{ color: theme.textSecondary }}>{time}</Text>
                ))}
              </View>
            </View>
          </ScrollView>
        )}

        <View className="flex-row gap-2.5 pt-3">
          <PillButton label="Add" icon="clipboard-outline" variant="soft" className="flex-1" onPress={paste} />
          <PillButton
            label="Share mine" icon="share-social-outline" className="flex-1"
            onPress={() => {
              if (mine.length === 0) Toast.show("Your timetable is empty", { type: "error" });
              else if (myName) share(myName);
              else setNaming(true);
            }}
          />
        </View>
      </View>

      {naming ? (
        <NameSheet
          onClose={() => setNaming(false)}
          onSave={(name) => {
            setNaming(false);
            setMyName(name);
            share(name);
          }}
        />
      ) : null}
      <ConfirmModal
        visible={removing !== null} title={`Remove ${removing ?? ""}?`} message="You can add them again with their link."
        confirmText="Remove" variant="destructive" icon="person-remove-outline"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) remove(removing);
          setRemoving(null);
        }}
      />
    </Container>
  );
}
