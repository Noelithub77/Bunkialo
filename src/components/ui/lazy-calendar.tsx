import { lazy, Suspense, type ComponentProps } from "react";
import { ActivityIndicator, View } from "react-native";
import type { Calendar as CalendarType, DateData } from "react-native-calendars";

export type { DateData };

type CalendarProps = ComponentProps<typeof CalendarType>;

const DeferredCalendar = lazy(() =>
  import("react-native-calendars").then((mod) => ({ default: mod.Calendar })),
);

export function Calendar(props: CalendarProps) {
  return (
    <Suspense
      fallback={
        <View className="h-[320px] items-center justify-center">
          <ActivityIndicator size="small" color="#71717A" />
        </View>
      }
    >
      <DeferredCalendar monthFormat="MMM yyyy" {...props} />
    </Suspense>
  );
}
