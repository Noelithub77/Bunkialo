import { Text } from "@/components/ui/text";
import { LANDING_PATH } from "@/constants/links";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps, ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

type Icon = ComponentProps<typeof Ionicons>["name"];

export const useTheme = () => useColorScheme() === "dark" ? Colors.dark : Colors.light;

/** One centred question under the logo. */
export function AssistantPage({ title, pills, children }: { title: string; pills?: string[]; children: ReactNode }) {
  const theme = useTheme();
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView contentContainerClassName="min-h-full items-center justify-center px-5 py-10" keyboardShouldPersistTaps="handled">
        <View className="w-full max-w-[420px] items-center gap-6">
          <a href={LANDING_PATH} aria-label="Bunkialo home">
            <img src="/logo.svg" alt="" width={64} height={64} className="block" />
          </a>
          <View className="items-center gap-3">
            <Text accessibilityRole="header" className="text-center text-[28px] font-extrabold leading-9" style={{ color: theme.text }}>
              {title}
            </Text>
            {pills?.length ? (
              <View className="flex-row flex-wrap justify-center gap-2">
                {pills.map((pill) => (
                  <Text key={pill} className="rounded-full border px-3 py-1 text-[13px] font-semibold" style={{ borderColor: theme.border, color: theme.textSecondary }}>
                    {pill}
                  </Text>
                ))}
              </View>
            ) : null}
          </View>
          {children}
        </View>
      </ScrollView>
    </GestureHandlerRootView>
  );
}

/** Rows with `open` lead to the thing itself, such as a file about to be sent. */
export function Facts({ rows }: { rows: { icon: Icon; text: string; label?: string; open?: () => void }[] }) {
  const theme = useTheme();
  return (
    <View className="w-full gap-4 rounded-3xl border p-5" style={{ borderColor: theme.border }}>
      {rows.map(({ icon, label, open, text }) => (
        <Pressable
          key={`${icon}${text}`}
          accessible
          accessibilityLabel={label ? `${label}, ${text}` : text}
          accessibilityRole={open ? "button" : undefined}
          className="flex-row items-start gap-3"
          disabled={!open}
          onPress={open}
        >
          <Ionicons name={icon} size={20} color={theme.amberInk} />
          <Text className="flex-1 text-[15px] leading-[21px]" style={{ color: theme.text }}>{text}</Text>
          {open ? <Text className="text-[13px] font-semibold leading-[21px]" style={{ color: theme.amberInk }}>View</Text> : null}
        </Pressable>
      ))}
    </View>
  );
}
