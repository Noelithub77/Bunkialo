import { Container } from "@/components/ui/container";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { lazy, Suspense } from "react";
import { ActivityIndicator, View } from "react-native";
import { Text } from "@/components/ui/text";

const CampusMapScreen = lazy(() => import("@/screens/campus-map-screen"));

const MapFallback = () => {
  const colorScheme = useColorScheme();
  const theme = colorScheme === "dark" ? Colors.dark : Colors.light;

  return (
    <Container>
      <View className="flex-1 items-center justify-center gap-4">
        <ActivityIndicator size="large" color={theme.text} />
        <Text className="text-sm font-medium" style={{ color: theme.textSecondary }}>
          Loading map
        </Text>
      </View>
    </Container>
  );
};

export default function CampusMapRoute() {
  return (
    <Suspense fallback={<MapFallback />}>
      <CampusMapScreen />
    </Suspense>
  );
}
