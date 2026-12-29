import { NearbeCredit } from "@/components/campus-map/nearbe-credit";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { PopupCustomContentProps } from "@/types";
import { lazy, Suspense } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/text";

// The drawing pulls in every floor plan, so it loads only when the popup shows.
const MapHero = lazy(() => import("@/components/campus-map/map-hero"));

export function CampusMapBanner() {
  return (
    <View className="mb-2 mt-8 w-full" style={{ aspectRatio: 360 / 258 }}>
      <Suspense fallback={null}>
        <MapHero />
      </Suspense>
    </View>
  );
}

export function CampusMapPopupContent({ popup }: PopupCustomContentProps) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <View className="gap-4 pb-1">
      <Text className="text-[16px] leading-6" style={{ color: theme.textSecondary }}>
        {popup.description}
      </Text>
      <View className="flex-row">
        <NearbeCredit />
      </View>
    </View>
  );
}
