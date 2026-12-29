import { DayBar, HourMarks } from "@/components/friends/day-bar";
import { FreeCard } from "@/components/friends/free-card";
import { DaySelector } from "@/components/timetable/day-selector";
import { Container } from "@/components/ui/container";
import { PillButton } from "@/components/ui/pill-button";
import { Colors } from "@/constants/theme";
import { term } from "@/data/timetable";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useMinute } from "@/hooks/use-minute";
import type { DayOfWeek } from "@/types";
import { androidAppLink, FRIENDS_ROUTE, freeTogether, openingDay, type SharedTimetable } from "@/utils/free-together";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { Text } from "@/components/ui/text";

const inAndroidBrowser = () => Platform.OS === "web" && /Android/i.test(navigator.userAgent);

/** A friend's free time, straight from their link, for someone who is not signed in. */
export function FriendLink({ shared, data }: { shared: SharedTimetable; data: string }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [now] = useMinute();
  const [day, setDay] = useState<DayOfWeek>(() => openingDay(new Date()));

  useEffect(() => {
    // Builds that cannot claim the web link are opened from here, once per link.
    if (!inAndroidBrowser() || sessionStorage.getItem(FRIENDS_ROUTE) === data) return;
    sessionStorage.setItem(FRIENDS_ROUTE, data);
    window.location.href = androidAppLink(data, window.location.href);
  }, [data]);

  if (shared.term !== term.id) {
    return (
      <Container>
        <View className="mx-auto w-full max-w-sm flex-1 items-center justify-center gap-2 px-6">
          <Text className="text-center text-[22px] font-bold" style={{ color: theme.text }}>This link is from another semester</Text>
          <Text className="text-center text-[15px]" style={{ color: theme.textSecondary }}>Ask {shared.name} for a new one.</Text>
        </View>
      </Container>
    );
  }

  const free = freeTogether([shared.busy], day);
  return (
    <Container>
      <View className="mx-auto w-full max-w-xl flex-1 px-4 pb-4 pt-5">
        <Text accessibilityRole="header" className="text-[24px] font-bold tracking-tight" style={{ color: theme.text }}>
          Free times
        </Text>
        <Text className="mt-0.5 text-[15px]" numberOfLines={1} style={{ color: theme.textSecondary }}>{shared.name}</Text>
        <View className="flex-1 gap-5 pt-2">
          <DaySelector today={now.getDay()} selectedDay={day} onSelect={setDay} />
          <FreeCard free={free} day={day} now={now} none="In class all day" />
          <View className="gap-4">
            <DayBar wide name="Classes" busy={shared.busy} day={day} free={free} />
            <HourMarks wide />
          </View>
        </View>
        <PillButton
          label="Compare with mine"
          onPress={() => {
            if (inAndroidBrowser()) window.location.href = androidAppLink(data);
            else router.replace(`/login?returnTo=${encodeURIComponent(`${FRIENDS_ROUTE}?d=${encodeURIComponent(data)}`)}`);
          }}
        />
      </View>
    </Container>
  );
}
