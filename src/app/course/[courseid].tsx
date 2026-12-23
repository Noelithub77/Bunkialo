import { Toast } from "@/components/shared/ui/molecules/toast";
import { Container } from "@/components/ui/container";
import { Colors } from "@/constants/theme";
import { CourseAttendancePanel } from "@/course/components/course-attendance";
import { CourseFiles } from "@/course/components/course-files";
import { resolveCourseColorFallback, softCourseColor } from "@/course/utils/course-utils";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { getCurrentBaseUrl } from "@/services/api";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useCourseLinkStore } from "@/stores/course-link-store";
import { useLmsResourcesStore } from "@/stores/lms-resources-store";
import { extractCourseName } from "@/utils/course-name";
import { haptic } from "@/utils/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useState, type ComponentProps } from "react";
import { Linking, Pressable, RefreshControl, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

type Tab = "attendance" | "files";
const TABS: { tab: Tab; label: string }[] = [{ tab: "attendance", label: "Attendance" }, { tab: "files", label: "Files" }];

function HeaderButton({ icon, label, onPress }: { icon: ComponentProps<typeof Ionicons>["name"]; label: string; onPress: () => void }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-full border active:opacity-60" style={{ borderColor: theme.border }}
    >
      <Ionicons name={icon} size={19} color={theme.text} />
    </Pressable>
  );
}

/** One course: attendance and LMS files. The id is the LMS course, or the Bunks course when it has no LMS page. */
export default function CourseScreen() {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const params = useLocalSearchParams<{ courseid: string; tab?: Tab }>();
  const id = params.courseid;

  const linkedKey = useCourseLinkStore((state) => state.identities.find((identity) => identity.lmsCourseId === id)?.key);
  const attendance = useAttendanceStore((state) =>
    state.courses.find((course) => course.courseId === linkedKey || course.courseId === id || course.lmsCourseId === id) ?? null);
  const bunkData = useBunkStore((state) =>
    state.courses.find(({ courseId }) => courseId === attendance?.courseId || courseId === linkedKey || courseId === id));
  const isCustom = bunkData?.isCustomCourse ?? false;
  const filesId = attendance ? attendance.lmsCourseId ?? (attendance.courseId === id ? null : id) : isCustom ? null : id;
  const title = useLmsResourcesStore((state) => filesId ? state.cacheByCourseId[filesId]?.tree.courseTitle : undefined);
  const name = bunkData?.config?.alias?.trim() || attendance?.courseName || bunkData?.courseName || (title ? extractCourseName(title) : "Course");
  const color = softCourseColor(bunkData?.config?.color ?? resolveCourseColorFallback(id), isDark);

  const hasAttendance = attendance !== null || isCustom;
  const [picked, setPicked] = useState<Tab>(params.tab ?? "files");
  const tab: Tab = !filesId ? "attendance" : !hasAttendance ? "files" : picked;

  const [adding, setAdding] = useState(false);
  const isSyncing = useAttendanceStore((state) => state.isLoading);
  const isLoadingFiles = useLmsResourcesStore((state) => filesId ? state.isLoadingByCourseId[filesId] ?? false : false);
  const refresh = () => {
    if (tab === "files" && filesId) void useLmsResourcesStore.getState().refreshCourseResources(filesId);
    else void useAttendanceStore.getState().fetchAttendance();
  };

  return (
    <Container>
      <KeyboardAwareScrollView
        bottomOffset={24} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 48 }} showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={tab === "files" ? isLoadingFiles : isSyncing} onRefresh={refresh} tintColor={theme.text} />}
      >
        <View className="flex-row justify-between">
          <HeaderButton icon="arrow-back" label="Back" onPress={() => router.canGoBack() ? router.back() : router.replace("/")} />
          {isCustom ? (
            <HeaderButton icon="add" label="Add bunk" onPress={() => setAdding(true)} />
          ) : filesId ? (
            <HeaderButton
              icon="open-outline" label="Open in LMS"
              onPress={() => Linking.openURL(`${getCurrentBaseUrl()}/course/view.php?id=${filesId}`).catch(() => Toast.show("Could not open LMS link", { type: "error" }))}
            />
          ) : null}
        </View>
        <Text accessibilityRole="header" className="mt-5 text-[26px] font-semibold leading-8" style={{ color: theme.text, letterSpacing: -0.5 }}>{name}</Text>

        {hasAttendance && filesId ? (
          <View accessibilityRole="tablist" className="mb-6 mt-5 flex-row rounded-full border p-1" style={{ borderColor: theme.border }}>
            {TABS.map((item) => {
              const selected = item.tab === tab;
              return (
                <Pressable
                  key={item.tab} accessibilityRole="tab" accessibilityState={{ selected }}
                  onPress={() => {
                    haptic("selection");
                    setPicked(item.tab);
                  }}
                  className="flex-1 items-center rounded-full py-2" style={selected ? { backgroundColor: isDark ? "#1C1C1C" : theme.text } : undefined}
                >
                  <Text className="text-[13px] font-semibold" style={{ color: selected ? (isDark ? theme.text : theme.background) : theme.textSecondary }}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : <View className="h-6" />}

        {tab === "files" && filesId ? (
          <CourseFiles courseId={filesId} color={color} />
        ) : (
          <CourseAttendancePanel course={attendance} bunkData={bunkData} name={name} color={color} adding={adding} onAdded={() => setAdding(false)} />
        )}
      </KeyboardAwareScrollView>
    </Container>
  );
}
