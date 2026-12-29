import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { isLiveBarOn } from "@/utils/live-updates/is-on";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

const MINT = "#36D988";
const CARD = "#1B1F1D";
// One day's classes, each in its own colour, with the current one in the middle.
const DAY_LINE = ["#8DB8EE", MINT, "#F2A65A"];

const SWITCH_ROW = {
  dark: { ink: "#FFC562", fill: "#301F06" },
  light: { ink: "#844800", fill: "#FFE9BF" },
};

/** A lock screen during a class, with the chip and the card where the phone puts them. */
export function LiveUpdatesBanner() {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <View
      className="mb-2 mt-8 h-[400px] w-full items-center overflow-hidden"
      accessible
      accessibilityLabel="A lock screen showing Cloud Computing in AB 211, with 24 minutes left"
    >
      <View
        className="h-[460px] w-[76%] overflow-hidden rounded-[44px] border-[5px]"
        style={{ borderColor: "#2B2B2D", backgroundColor: Colors.black }}
      >
        <LinearGradient
          colors={["#1D5A44", "#0C2A24", Colors.black]}
          locations={[0, 0.4, 0.85]}
          style={{ position: "absolute", inset: 0 }}
        />
        <View className="flex-row items-center justify-between px-4 pt-3.5">
          <View className="flex-row items-center gap-1 rounded-full px-2.5 py-1" style={{ backgroundColor: MINT }}>
            <Ionicons name="school" size={12} color={Colors.black} />
            <Text className="text-[12px] font-bold" style={{ color: Colors.black }}>24 min</Text>
          </View>
          <Ionicons name="battery-half" size={18} color={Colors.white} />
        </View>
        <View className="items-center pt-9">
          <Text className="text-[14px] font-medium" style={{ color: "#CFE9DE" }}>Wed</Text>
          <Text className="text-[68px] font-semibold leading-[78px]" style={{ color: Colors.white, letterSpacing: -2 }}>9:31</Text>
        </View>
        <View className="mx-2.5 mt-8 gap-2.5 rounded-[24px] p-4" style={{ backgroundColor: CARD }}>
          <View className="flex-row items-center gap-1.5">
            <Image
              source={require("../../../../assets/images/icon.png")}
              style={{ width: 18, height: 18, borderRadius: 9 }}
            />
            <Text className="flex-1 text-[12px]" style={{ color: "#A8B5AE" }}>Bunkialo</Text>
            <Text className="text-[12px]" style={{ color: "#A8B5AE" }}>Ends 9:55 am</Text>
          </View>
          <View>
            <Text className="text-[18px] font-bold" style={{ color: Colors.white }}>Cloud Computing</Text>
            <Text className="text-[15px]" style={{ color: "#DFE6E2" }}>AB 211</Text>
          </View>
          <View className="h-6 justify-center">
            <View className="flex-row gap-1">
              {DAY_LINE.map((color) => (
                <View key={color} className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: color }} />
              ))}
            </View>
            <View
              className="absolute left-[49%] h-6 w-6 rounded-full border-[3px]"
              style={{ backgroundColor: MINT, borderColor: CARD }}
            />
          </View>
        </View>
      </View>
      {/* The phone runs off the bottom of the picture instead of ending in a hard edge. */}
      <LinearGradient
        colors={[`${theme.sheet}00`, theme.sheet]}
        pointerEvents="none"
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 48 }}
      />
    </View>
  );
}

/** The popup's button, drawn as the Android switch it leads to. */
export function LiveUpdatesButton({ onPress }: { onPress: () => void }) {
  const { ink, fill } = useColorScheme() === "dark" ? SWITCH_ROW.dark : SWITCH_ROW.light;
  const isOn = isLiveBarOn();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Live updates, opens Android settings"
      onPress={onPress}
      className="h-[68px] flex-row items-center justify-between rounded-[24px] pl-5 pr-4 active:opacity-80"
      style={{ backgroundColor: fill }}
    >
      <Text className="text-[18px] font-bold" style={{ color: ink }}>Live updates</Text>
      <View className={`h-8 w-[54px] justify-center rounded-full px-1 ${isOn ? "items-end" : "items-start"}`} style={{ backgroundColor: isOn ? ink : `${ink}40` }}>
        <View className="h-6 w-6 rounded-full" style={{ backgroundColor: isOn ? fill : Colors.white }} />
      </View>
    </Pressable>
  );
}
