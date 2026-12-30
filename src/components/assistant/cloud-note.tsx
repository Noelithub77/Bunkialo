import { PopupSheet } from "@/components/ui/popup-sheet";
import { Text } from "@/components/ui/text";
import { SOURCE_URL } from "@/constants/links";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState, type ComponentProps } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";

type Icon = ComponentProps<typeof Ionicons>["name"];

type Stop = { icon: Icon; name: string; ours?: boolean };

const AI: Stop = { icon: "sparkles-outline", name: "Your AI" };
const BUNKIALO: Stop = { icon: "lock-closed-outline", name: "Bunkialo", ours: true };
const COLLEGE: Stop = { icon: "school-outline", name: "College" };

/** What one side sends to the other. */
function Hop({ from, to, sends, children }: { from: Stop; to: Stop; sends: string; children: string }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const stop = ({ icon, name, ours }: Stop) => (
    <View className="w-20 items-center">
      <View
        className="h-12 w-12 items-center justify-center rounded-full border"
        style={{ backgroundColor: ours ? Colors.accent : theme.sheet, borderColor: ours ? Colors.accent : theme.sheetBorder }}
      >
        <Ionicons name={icon} size={21} color={ours ? Colors.dark.onAmber : theme.text} />
      </View>
      <Text className="mt-2 text-[14px] font-bold" style={{ color: theme.text }}>{name}</Text>
    </View>
  );
  return (
    <View className="gap-3">
      <View accessible accessibilityLabel={`${from.name} sends ${to.name} the ${sends}`} className="flex-row">
        {stop(from)}
        {/* The line reaches the circles, which are narrower than their columns. */}
        <View className="-mx-4 h-12 flex-1 justify-center">
          <Text className="absolute inset-x-0 top-0 text-center text-[13px] font-semibold" style={{ color: theme.amberInk }}>{sends}</Text>
          <View className="h-0.5" style={{ backgroundColor: Colors.accent }} />
        </View>
        {stop(to)}
      </View>
      <Text className="text-[14px] leading-5" style={{ color: theme.textSecondary }}>{children}</Text>
    </View>
  );
}

function PasswordSheet({ onClose }: { onClose: () => void }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <PopupSheet title="How your password is kept" onClose={onClose}>
      <ScrollView className="shrink" contentContainerClassName="gap-7 pb-1 pt-1">
        <Hop from={AI} to={BUNKIALO} sends="OAuth token">
          Claude and ChatGPT get a token. They never see your password.
        </Hop>
        <Hop from={BUNKIALO} to={COLLEGE} sends="Password">
          Stored with AES-256 encryption, with the key kept separately. Used only to sign in to your college.
        </Hop>
        <Text className="-mt-3 text-[14px] leading-5" style={{ color: theme.text }}>Disconnect AI and sign out to delete it.</Text>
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
export function CloudNote({ brief = false }: { /** Fits beside a heading. */ brief?: boolean }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Connects through Bunkialo's cloud. How your password is handled"
        className={`flex-row items-center justify-center gap-1.5 active:opacity-60 ${brief ? "" : "px-4 py-2"}`}
        hitSlop={brief ? 14 : 8}
        onPress={() => setOpen(true)}
      >
        <Ionicons name="cloud-outline" size={12} color={theme.textSecondary} style={{ opacity: 0.75 }} />
        <Text className="text-[11.5px]" style={{ color: theme.textSecondary, opacity: 0.75 }}>{brief ? "Through our cloud" : "Connects through Bunkialo's cloud"}</Text>
        <Ionicons name="help-circle-outline" size={14} color={theme.amberInk} />
      </Pressable>
      {open ? <PasswordSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}
