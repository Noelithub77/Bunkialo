import { isRunningInExpoGo } from "expo";
import { Directory, File } from "expo-file-system";
import { requireOptionalNativeModule } from "expo";
import { widgetsDirectory } from "expo-widgets";
import { Platform } from "react-native";
import WidgetRefresh from "../../modules/widget-refresh";
import { useAuthStore } from "@/stores/auth-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useTimetableStore } from "@/stores/timetable-store";
import {
  buildMessWidgetProps,
  buildTimetableWidgetProps,
  getWidgetBoundaries,
  getWidgetTimelineDates,
} from "./data";
import { encodeWidgetGradient, type WidgetGradient } from "./gradient-png";
import { mealPhotoFile } from "@/services/meal-photo-files";
import { dishPhoto } from "@/utils/dishes";
import type { ScheduleWidgetProps } from "@/types";

const GRADIENT_VERSION = 1;

// Android refuses the whole widget when one value is undefined, so a missing image is left out.
const image = (key: "darkBackgroundImage" | "lightBackgroundImage" | "plateImage", uri: string | undefined) =>
  uri ? { [key]: uri } : {};

// Each accent and theme gets one cached gradient image in the widgets directory.
const withGradients = (props: ScheduleWidgetProps, style: WidgetGradient): ScheduleWidgetProps => {
  if (!widgetsDirectory) return props;
  const imageFor = (color: string, dark: boolean): string | undefined => {
    const name = `gradient-${style}-v${GRADIENT_VERSION}-${dark ? "dark" : "light"}-${color.replace("#", "").toLowerCase()}.png`;
    try {
      const file = new File(widgetsDirectory, name);
      if (!file.exists) file.write(encodeWidgetGradient(color, dark, 96, style));
      return file.uri;
    } catch (error) {
      console.warn("Widget gradient could not be written", error);
      return undefined;
    }
  };
  return {
    ...props,
    cards: props.cards.map((card) => ({
      ...card,
      ...image("darkBackgroundImage", imageFor(card.color, true)),
      ...image("lightBackgroundImage", imageFor(card.color, false)),
    })),
  };
};

/** Gives each meal its dish's plate. */
const withPlates = async (props: ScheduleWidgetProps): Promise<ScheduleWidgetProps> => {
  if (!widgetsDirectory) return props;
  const directory = new Directory(widgetsDirectory);
  return {
    ...props,
    cards: await Promise.all(props.cards.map(async (card) => {
      const photo = dishPhoto(card.dish ?? "");
      if (!photo) return card;
      return { ...card, ...image("plateImage", await mealPhotoFile(photo, "plate", directory)) };
    })),
  };
};

export async function syncHomeWidgets(): Promise<void> {
  if (isRunningInExpoGo() || !requireOptionalNativeModule("ExpoWidgets")) return;
  const bunk = useBunkStore.getState();
  const timetable = useTimetableStore.getState();
  const auth = useAuthStore.getState();
  if (
    !bunk.hasHydrated ||
    !useTimetableStore.persist.hasHydrated() ||
    auth.isCheckingAuth
  )
    return;
  let classes = buildTimetableWidgetProps(
    auth.isLoggedIn ? timetable.slots : [],
    bunk.courses,
    bunk.hiddenCourses,
    auth.isLoggedIn,
  );
  let meals = buildMessWidgetProps();
  if (Platform.OS === "android") {
    classes = withGradients(classes, "course");
    meals = withGradients(await withPlates(meals), "rise");
  }
  const [timetableWidget, messWidget] =
    Platform.OS === "ios"
      ? await Promise.all([import("./timetable.ios"), import("./mess.ios")])
      : await Promise.all([
          import("./timetable.android"),
          import("./mess.android"),
        ]);
  if (Platform.OS === "ios") {
    timetableWidget.default.updateTimeline(
      getWidgetTimelineDates(classes.cards).map((date) => ({
        date,
        props: classes,
      })),
    );
    messWidget.default.updateTimeline(
      getWidgetTimelineDates(meals.cards).map((date) => ({
        date,
        props: meals,
      })),
    );
  } else {
    timetableWidget.default.updateSnapshot(classes);
    messWidget.default.updateSnapshot(meals);
    await WidgetRefresh?.setSchedule(
      getWidgetBoundaries([...classes.cards, ...meals.cards]),
    );
  }
}
