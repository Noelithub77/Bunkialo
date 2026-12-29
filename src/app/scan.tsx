import { useLocalSearchParams } from "expo-router";
import { lazy, Suspense } from "react";
import { View } from "react-native";

const ScanScreen = lazy(() => import("@/screens/scan-screen"));

export default function ScanRoute() {
  const { assignment = "", title = "", limit } = useLocalSearchParams<{ assignment?: string; title?: string; limit?: string }>();
  return (
    <Suspense fallback={<View className="flex-1 bg-black" />}>
      <ScanScreen assignmentId={assignment} title={title} maxBytes={limit ? Number(limit) : null} />
    </Suspense>
  );
}
