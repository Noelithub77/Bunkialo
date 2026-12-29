import { Container } from "@/components/ui/container";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useFeedbackAutofillStore } from "@/stores/feedback-autofill-store";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Fragment } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

const ROWS = [
  { route: "/rewind", icon: "play-back-outline", label: "Bunkialo Rewind" },
  { route: "/friends", icon: "people-outline", label: "Free together" },
  { route: "/course-feedback", icon: "chatbox-ellipses-outline", label: "Course feedback" },
  { route: "/acad-cal", icon: "calendar-outline", label: "Academic calendar" },
] as const;

export default function MoreScreen() {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const pendingCount = useFeedbackAutofillStore(
    (state) =>
      Object.values(state.courses).filter((entry) => entry.status === "pending")
        .length,
  );

  return (
    <Container>
      <View className="flex-1 gap-4 p-4">
        <View className="flex-row items-center gap-4">
          <Pressable
            accessibilityLabel="Back"
            onPress={() => router.back()}
            className="h-10 w-10 items-center justify-center rounded-full"
            style={{ backgroundColor: theme.backgroundSecondary }}
            hitSlop={8}
          >
            <Ionicons name="arrow-back" size={20} color={theme.text} />
          </Pressable>
          <Text className="text-[28px] font-bold" style={{ color: theme.text }}>
            More
          </Text>
        </View>

        <View
          className="overflow-hidden rounded-2xl border"
          style={{ borderColor: theme.border }}
        >
          {ROWS.map(({ route, icon, label }, index) => (
            <Fragment key={route}>
              {index > 0 ? <View className="mx-5 h-px" style={{ backgroundColor: theme.border }} /> : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(route)}
                className="min-h-24 flex-row items-center gap-4 px-5 py-6 active:opacity-70"
              >
                <Ionicons name={icon} size={26} color={theme.textSecondary} />
                <Text className="flex-1 text-[18px] font-semibold" style={{ color: theme.text }}>{label}</Text>
                {route === "/course-feedback" && pendingCount > 0 ? (
                  <View
                    className="flex-row items-center gap-1.5 rounded-full px-2.5 py-1"
                    style={{ backgroundColor: theme.backgroundSecondary }}
                  >
                    <View className="h-2 w-2 rounded-full" style={{ backgroundColor: Colors.status.warning }} />
                    <Text className="text-[12px] font-medium" style={{ color: theme.text }}>{pendingCount} pending</Text>
                  </View>
                ) : null}
                <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
              </Pressable>
            </Fragment>
          ))}
        </View>
      </View>
    </Container>
  );
}
