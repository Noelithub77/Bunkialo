import { appFont } from "@/components/ui/text";
import { lazy, Suspense, type ComponentProps } from "react";
import { ActivityIndicator, View } from "react-native";
import type { Calendar as CalendarType, DateData } from "react-native-calendars";

export type { DateData };

type CalendarProps = ComponentProps<typeof CalendarType>;

const DeferredCalendar = lazy(() =>
  import("react-native-calendars").then((mod) => ({ default: mod.Calendar })),
);

const fonts = appFont && {
  textDayFontFamily: appFont.fontFamily,
  textMonthFontFamily: appFont.fontFamily,
  textDayHeaderFontFamily: appFont.fontFamily,
};

export function Calendar({ theme, ...props }: CalendarProps) {
  return (
    <Suspense
      fallback={
        <View className="h-[320px] items-center justify-center">
          <ActivityIndicator size="small" color="#71717A" />
        </View>
      }
    >
      <DeferredCalendar monthFormat="MMM yyyy" theme={{ ...fonts, ...theme }} {...props} />
    </Suspense>
  );
}
