import { PopupSheet } from "@/components/ui/popup-sheet";
import { Text } from "@/components/ui/text";
import { SOURCE_URL } from "@/constants/links";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState, type ComponentProps } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";

type Icon = ComponentProps<typeof Ionicons>["name"];

const PATH: { icon: Icon; name: string; what: string }[] = [
  { icon: "person-outline", name: "You", what: "Sign in once" },
  { icon: "lock-closed-outline", name: "Bunkialo cloud", what: "Keeps it locked" },
  { icon: "school-outline", name: "College", what: "Signs you in" },
];

const FACTS: { icon: Icon; text: string }[] = [
  { icon: "eye-off-outline", text: "Claude and ChatGPT never get your password" },
  { icon: "key-outline", text: "Bunkialo's server unlocks it only to sign in to the college for you" },
  { icon: "trash-outline", text: "Disconnect every assistant and their copy is deleted" },
  { icon: "phone-portrait-outline", text: "The Android app keeps its own login on your phone" },
];

function PasswordSheet({ onClose }: { onClose: () => void }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <PopupSheet title="Your password" onClose={onClose}>
      <ScrollView className="shrink" contentContainerClassName="gap-6 pb-1">
        <View className="pt-1">
          {/* The line runs behind the circles, from the middle of the first to the middle of the last. */}
          <View className="absolute h-0.5" style={{ backgroundColor: Colors.accent, left: "16.6%", right: "16.6%", top: 31 }} />
          <View className="flex-row">
            {PATH.map(({ icon, name, what }, index) => {
              const middle = index === 1;
              return (
                <View key={name} accessible accessibilityLabel={`${name}: ${what}`} className="flex-1 items-center">
                  <View
                    className="h-14 w-14 items-center justify-center rounded-full border"
                    style={{ backgroundColor: middle ? Colors.accent : theme.sheet, borderColor: middle ? Colors.accent : theme.sheetBorder }}
                  >
                    <Ionicons name={icon} size={24} color={middle ? Colors.dark.onAmber : theme.text} />
                  </View>
                  <Text className="mt-2.5 text-center text-[14px] font-bold" style={{ color: theme.text }}>{name}</Text>
                  <Text className="text-center text-[13px] leading-5" style={{ color: theme.textSecondary }}>{what}</Text>
                </View>
              );
            })}
          </View>
        </View>
        <View className="gap-3.5">
          {FACTS.map(({ icon, text }) => (
            <View key={icon} className="flex-row items-start gap-3">
              <Ionicons name={icon} size={19} color={theme.amberInk} style={{ marginTop: 1 }} />
              <Text className="flex-1 text-[15px] leading-[21px]" style={{ color: theme.text }}>{text}</Text>
            </View>
          ))}
        </View>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Open source. Read the code on GitHub"
          className="flex-row items-center gap-3 rounded-full border px-4 py-3 active:opacity-60"
          style={{ borderColor: theme.sheetBorder }}
          onPress={() => void Linking.openURL(SOURCE_URL)}
        >
          <Ionicons name="logo-github" size={20} color={theme.text} />
          <Text className="flex-1 text-[15px] font-semibold" style={{ color: theme.text }}>Open source</Text>
          <Text className="text-[13px] font-semibold" style={{ color: theme.amberInk }}>Read the code</Text>
        </Pressable>
      </ScrollView>
    </PopupSheet>
  );
}

/** Says that assistants work through Bunkialo's server, and explains on request what happens to the password there. */
export function CloudNote() {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Connects through Bunkialo's cloud. How your password is handled"
        className="flex-row items-center justify-center gap-1.5 px-4 py-2 active:opacity-60"
        hitSlop={8}
        onPress={() => setOpen(true)}
      >
        <Ionicons name="cloud-outline" size={12} color={theme.textSecondary} style={{ opacity: 0.75 }} />
        <Text className="text-[11.5px]" style={{ color: theme.textSecondary, opacity: 0.75 }}>Connects through Bunkialo&apos;s cloud</Text>
        <Ionicons name="help-circle-outline" size={14} color={theme.amberInk} />
      </Pressable>
      {open ? <PasswordSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}
