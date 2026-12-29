import { PullRefresh } from "@/components/ui/pull-refresh";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { Container } from "@/components/ui/container";
import { Colors } from "@/constants/theme";
import { CourseAttendancePanel } from "@/course/components/course-attendance";
import { CourseFiles } from "@/course/components/course-files";
import { TopGlow } from "@/course/components/top-glow";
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
import { Linking, Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

const ATTENDANCE_PORTAL = "https://attendance.iiitkottayam.ac.in/student";
type Tab = "attendance" | "files";
type IconName = ComponentProps<typeof Ionicons>["name"];
const TABS: { tab: Tab; label: string; icon: IconName; selectedIcon: IconName }[] = [
  { tab: "attendance", label: "Attendance", icon: "calendar-outline", selectedIcon: "calendar" },
  { tab: "files", label: "Files", icon: "folder-outline", selectedIcon: "folder" },
];

function HeaderButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-full border active:opacity-60" style={{ borderColor: theme.border, backgroundColor: theme.background }}
    >
      <Ionicons name={icon} size={19} color={theme.text} />
    </Pressable>
  );
}

/** One course: attendance and LMS files. The id is the LMS course, or the Bunks course when it has no LMS page. */
export default function CourseScreen() {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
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

  const hasAttendance = attendance !== null || isCustom;
  const [picked, setPicked] = useState<Tab>(params.tab ?? "files");
  const tab: Tab = !filesId ? "attendance" : !hasAttendance ? "files" : picked;

  const link = tab === "attendance" && attendance?.attendanceCourseId ? { label: "Attendance portal", url: ATTENDANCE_PORTAL }
    : filesId ? { label: "Open in LMS", url: `${getCurrentBaseUrl()}/course/view.php?id=${filesId}` } : null;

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
        refreshControl={<PullRefresh refreshing={tab === "files" ? isLoadingFiles : isSyncing} onRefresh={refresh} />}
      >
        <TopGlow {...(tab === "files" ? { top: 0, height: 250 } : { top: 36, height: 410 })} />
        <View className="flex-row items-center justify-between">
          <HeaderButton icon="arrow-back" label="Back" onPress={() => router.canGoBack() ? router.back() : router.replace("/")} />
          {hasAttendance && filesId && (
            <View accessibilityRole="tablist" className="flex-row rounded-full border p-[3px]" style={{ borderColor: theme.border, backgroundColor: theme.background }}>
              {TABS.map((item) => {
                const selected = item.tab === tab;
                return (
                  <Pressable
                    key={item.tab} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{ selected }}
                    onPress={() => {
                      haptic("selection");
                      setPicked(item.tab);
                    }}
                    hitSlop={{ top: 6, bottom: 6 }} className="h-9 flex-row items-center justify-center gap-2 rounded-full px-4" style={selected ? { backgroundColor: Colors.accent } : undefined}
                  >
                    <Ionicons name={selected ? item.selectedIcon : item.icon} size={17} color={selected ? Colors.dark.onAmber : theme.textSecondary} />
                    {selected && <Text className="text-[13px] font-semibold" style={{ color: Colors.dark.onAmber }}>{item.label}</Text>}
                  </Pressable>
                );
              })}
            </View>
          )}
          {isCustom ? (
            <HeaderButton icon="add" label="Add bunk" onPress={() => setAdding(true)} />
          ) : link ? (
            <HeaderButton
              icon="open-outline" label={link.label}
              onPress={() => Linking.openURL(link.url).catch(() => Toast.show("Could not open the link", { type: "error" }))}
            />
          ) : <View className="w-11" />}
        </View>
        <Text accessibilityRole="header" className="mb-8 mt-6 text-center text-[22px] font-semibold leading-7" style={{ color: theme.text, letterSpacing: -0.4 }}>{name}</Text>

        {tab === "files" && filesId ? (
          <CourseFiles courseId={filesId} />
        ) : (
          <CourseAttendancePanel course={attendance} bunkData={bunkData} name={name} adding={adding} onAdded={() => setAdding(false)} />
        )}
      </KeyboardAwareScrollView>
    </Container>
  );
}
