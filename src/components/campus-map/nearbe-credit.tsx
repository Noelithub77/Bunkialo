import { Colors } from "@/constants/theme";
import { NEARBE_URL } from "@/data/campus-map";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { Image } from "expo-image";
import { Linking, Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

export function NearbeCredit() {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Map by Nearbe"
      hitSlop={6}
      onPress={() => void Linking.openURL(NEARBE_URL)}
      className="flex-row items-center self-center gap-1.5 active:opacity-70"
    >
      <Text className="text-[11.5px]" style={{ color: theme.textSecondary }}>Map by</Text>
      {/* The logo is drawn on black, so light mode keeps it on a black pill. */}
      <View className="overflow-hidden rounded-full bg-black" style={{ paddingHorizontal: dark ? 0 : 8 }}>
        <Image source={require("../../../assets/icons/nearbe.webp")} style={{ width: 90, height: 23 }} contentFit="contain" />
      </View>
    </Pressable>
  );
}
