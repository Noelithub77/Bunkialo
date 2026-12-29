import { LmsAttachmentCard } from "@/components/lms/attachment-card";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { IconTile } from "@/components/ui/icon-tile";
import { RowCard } from "@/components/ui/row-card";
import { Colors } from "@/constants/theme";
import { moduleLook } from "@/course/constants/module-looks";
import { itemNodeKey, sectionNodeKey } from "@/course/utils/course-utils";
import { parseAssignmentIdFromUrl } from "@/course/utils/event-route";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useAuthStore } from "@/stores/auth-store";
import { LMS_RESOURCES_STALE_MS, useLmsResourcesStore } from "@/stores/lms-resources-store";
import type { LmsResourceItemNode } from "@/types";
import { scheduleDeferredTask } from "@/utils/scheduling";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Linking, Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

// One shared object: a new one on every read would make the screen render forever.
const NOTHING_EXPANDED: Record<string, boolean> = {};

const openLink = async (url: string) => {
  try {
    await Linking.openURL(url);
  } catch {
    Toast.show("Could not open LMS link", { type: "error" });
  }
};

/** A course's LMS page as plain sections and rows. */
export function CourseFiles({ courseId }: { courseId: string }) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const isOffline = useAuthStore((state) => state.isOffline);
  const hasHydrated = useLmsResourcesStore((state) => state.hasHydrated);
  const entry = useLmsResourcesStore((state) => state.cacheByCourseId[courseId]);
  const expandedByNode = useLmsResourcesStore((state) => state.expandedByCourseId[courseId] ?? NOTHING_EXPANDED);
  const isLoading = useLmsResourcesStore((state) => state.isLoadingByCourseId[courseId] ?? false);
  const error = useLmsResourcesStore((state) => state.errorByCourseId[courseId] ?? null);
  const fetchCourseResources = useLmsResourcesStore((state) => state.fetchCourseResources);
  const refreshCourseResources = useLmsResourcesStore((state) => state.refreshCourseResources);
  const toggleNodeExpanded = useLmsResourcesStore((state) => state.toggleNodeExpanded);

  useEffect(() => {
    if (!hasHydrated || (entry && Date.now() - entry.lastSyncTime <= LMS_RESOURCES_STALE_MS)) return;
    const task = scheduleDeferredTask(() => void fetchCourseResources(courseId, { silent: Boolean(entry) }));
    return () => task.cancel();
  }, [courseId, entry, fetchCourseResources, hasHydrated]);

  const openItem = (item: LmsResourceItemNode) => {
    if (item.moduleType === "forum") {
      router.push({ pathname: "/lms-forum", params: { url: item.url, title: item.title, color: theme.amberInk } });
      return;
    }
    const assignmentId = item.moduleType === "assign" ? parseAssignmentIdFromUrl(item.url) : null;
    if (assignmentId) {
      router.push({ pathname: "/course/[courseid]/assignment/[assignmentid]", params: { courseid: courseId, assignmentid: assignmentId } });
      return;
    }
    void openLink(item.url);
  };

  if (!entry) {
    return error && !isLoading ? (
      <View className="items-center gap-4 py-10">
        <Text className="text-center text-[14px]" style={{ color: theme.textSecondary }}>{isOffline ? "Offline, and no files are saved yet" : "Could not load the files"}</Text>
        <Pressable
          accessibilityRole="button" onPress={() => void refreshCourseResources(courseId)}
          className="rounded-full border px-5 py-2.5 active:opacity-60" style={{ borderColor: theme.border }}
        >
          <Text className="text-[14px] font-medium" style={{ color: theme.text }}>Try again</Text>
        </Pressable>
      </View>
    ) : <ActivityIndicator className="py-12" color={theme.text} />;
  }

  const sections = entry.tree.sections.filter(({ items }) => items.length > 0);
  // One row for each item, and one for each file of an open folder.
  const rows = (item: LmsResourceItemNode) => {
    if (item.moduleType === "resource") {
      return [<LmsAttachmentCard key={item.id} row attachment={{ id: item.id, name: item.title, url: item.url }} color={theme.amberInk} kindHint={item.fileTypeHint ?? undefined} />];
    }
    const isFolder = item.moduleType === "folder" && item.children.length > 0;
    const key = itemNodeKey(item);
    const isOpen = isFolder && (expandedByNode[key] ?? !item.initiallyCollapsed);
    const look = moduleLook(item.moduleType, isDark);
    return [
      <Pressable
        key={item.id} accessibilityRole="button" accessibilityState={isFolder ? { expanded: isOpen } : undefined}
        onPress={() => isFolder ? toggleNodeExpanded(courseId, key) : openItem(item)}
        className="flex-row items-center gap-3 px-3.5 py-2.5 active:opacity-60"
      >
        <IconTile icon={look.icon} color={look.color} />
        <View className="flex-1">
          <Text className="text-[15px] font-medium leading-5" numberOfLines={2} style={{ color: theme.text }}>{item.title}</Text>
          {item.availabilityText && <Text className="mt-0.5 text-[13px]" numberOfLines={2} style={{ color: theme.amberInk }}>{item.availabilityText}</Text>}
        </View>
        {isFolder && <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={16} color={theme.textSecondary} />}
      </Pressable>,
      ...(isOpen ? item.children.map((child) => <View key={child.id} className="pl-6"><LmsAttachmentCard row attachment={child} color={theme.amberInk} /></View>) : []),
    ];
  };

  const offline = isOffline && <Text className="text-center text-[13px]" style={{ color: theme.amberInk }}>Offline, showing saved files</Text>;

  // Every course starts with an announcements page, so that alone means nothing was added.
  const items = sections.flatMap((section) => section.items);
  if (items.every(({ moduleType }) => moduleType === "forum")) {
    return (
      <View className="gap-6">
        {offline}
        {items.length > 0 && <RowCard>{items.flatMap(rows)}</RowCard>}
        <View className="items-center gap-3 py-12">
          <Ionicons name="folder-open-outline" size={36} color={theme.textSecondary} />
          <Text className="text-[16px] font-semibold" style={{ color: theme.text }}>No files on the LMS yet</Text>
        </View>
      </View>
    );
  }

  return (
    <View className="gap-6">
      {offline}
      {sections.map((section) => {
        const key = sectionNodeKey(section);
        const isOpen = expandedByNode[key] ?? !section.initiallyCollapsed;
        return (
          <View key={section.id}>
            <Pressable
              accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => toggleNodeExpanded(courseId, key)}
              hitSlop={8} className="flex-row items-center gap-3 px-0.5 active:opacity-60"
            >
              <Text className="flex-1 text-[14px] font-semibold" numberOfLines={2} style={{ color: theme.text, opacity: 0.85 }}>{section.title}</Text>
              <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={16} color={theme.textSecondary} />
            </Pressable>
            {isOpen && <View className="mt-3"><RowCard>{section.items.flatMap(rows)}</RowCard></View>}
          </View>
        );
      })}
    </View>
  );
}
