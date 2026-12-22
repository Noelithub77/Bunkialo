import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text, View } from "react-native";

const MINT = "#36D988";

/** The live card as the phone draws it, with its chip above. */
export function LiveUpdatesBanner() {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  return (
    <View className="mb-5 mt-14 w-full items-center gap-3 px-6">
      <View className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5" style={{ backgroundColor: MINT }}>
        <Ionicons name="school" size={13} color={Colors.black} />
        <Text className="text-[13px] font-bold" style={{ color: Colors.black }}>24 min</Text>
      </View>
      <View
        className="w-full gap-3 rounded-3xl border px-4 py-4"
        style={{ backgroundColor: theme.background, borderColor: MINT + (dark ? "4A" : "66") }}
      >
        <View className="flex-row items-end justify-between">
          <View className="shrink gap-0.5">
            <Text className="text-[16px] font-semibold" style={{ color: theme.text }}>Cloud Computing</Text>
            <Text className="text-[13px]" style={{ color: theme.textSecondary }}>AB 211</Text>
          </View>
          <Text className="text-[13px]" style={{ color: theme.textSecondary }}>Ends 9:55 am</Text>
        </View>
        <View className="h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: theme.border }}>
          <View className="h-full w-[56%] rounded-full" style={{ backgroundColor: MINT }} />
        </View>
      </View>
    </View>
  );
}
