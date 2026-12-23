import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { PopupNotice } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { Text, View } from "react-native";

const MINT = "#36D988";
// The day's classes so far and ahead, in minutes.
const DAY_LINE = [
  { minutes: 55, color: "#8DB8EE" },
  { minutes: 55, color: MINT },
  { minutes: 55, color: "#F2A65A" },
];

/** The status bar chip and the lock screen card, as the phone draws them during a class. */
export function LiveUpdatesBanner() {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <View className="mb-6 mt-16 w-full gap-4 px-5">
      <View className="flex-row items-center justify-between px-2">
        <Text className="text-[16px] font-semibold" style={{ color: theme.text }}>9:31</Text>
        <View className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5" style={{ backgroundColor: MINT }}>
          <Ionicons name="school" size={15} color={Colors.black} />
          <Text className="text-[15px] font-bold" style={{ color: Colors.black }}>24 min</Text>
        </View>
      </View>
      <View
        className="w-full gap-4 rounded-3xl border p-5"
        style={{ backgroundColor: theme.background, borderColor: MINT + "66" }}
      >
        <View className="gap-1">
          <Text className="text-[20px] font-bold" style={{ color: theme.text }}>Cloud Computing</Text>
          <View className="flex-row items-center justify-between">
            <Text className="text-[17px] font-semibold" style={{ color: theme.text }}>AB 211</Text>
            <Text className="text-[15px]" style={{ color: theme.textSecondary }}>Ends 9:55 am</Text>
          </View>
        </View>
        <View className="h-7 justify-center">
          <View className="flex-row gap-1">
            {DAY_LINE.map(({ minutes, color }) => (
              <View key={color} className="h-2 rounded-full" style={{ flex: minutes, backgroundColor: color }} />
            ))}
          </View>
          <View
            className="absolute left-[50%] h-7 w-7 items-center justify-center rounded-full"
            style={{ backgroundColor: MINT }}
          >
            <Ionicons name="school" size={15} color={Colors.black} />
          </View>
        </View>
      </View>
    </View>
  );
}

/** The switch to look for on the Android page that opens next. */
function LiveUpdatesSwitchBanner() {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <View className="mb-6 mt-16 w-full px-5">
      <View className="gap-5 rounded-3xl border p-5" style={{ backgroundColor: theme.background, borderColor: theme.border }}>
        <View className="flex-row items-center gap-3">
          <Image
            source={require("../../../../assets/images/icon.png")}
            style={{ width: 36, height: 36, borderRadius: 18 }}
          />
          <Text className="text-[17px] font-semibold" style={{ color: theme.text }}>Bunkialo</Text>
        </View>
        <View className="flex-row items-center justify-between">
          <Text className="text-[17px]" style={{ color: theme.text }}>Live updates</Text>
          <View className="h-8 w-[52px] items-end justify-center rounded-full px-1" style={{ backgroundColor: MINT }}>
            <View className="h-6 w-6 rounded-full" style={{ backgroundColor: Colors.white }} />
          </View>
        </View>
      </View>
    </View>
  );
}

/** Replaces the offer when Android's own switch is off, since an app cannot turn that on itself. */
export const showLiveUpdatesSwitch = (offer: PopupNotice): PopupNotice => ({
  ...offer,
  title: "One switch left",
  description: "Turn on live updates on the next page, then come back.",
  ctaLabel: "Open settings",
  banner: LiveUpdatesSwitchBanner,
});
