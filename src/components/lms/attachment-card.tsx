import { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  Linking,
  ActivityIndicator,
  Pressable,
  View,
  useWindowDimensions,
} from "react-native";
import { Text } from "@/components/ui/text";
import { Image } from "expo-image";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { IconTile } from "@/components/ui/icon-tile";
import { Colors } from "@/constants/theme";
import { moduleLook } from "@/course/constants/module-looks";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLmsAttachmentScope } from "@/hooks/use-lms-attachment-scope";
import { useSavedLmsFileStore } from "@/stores/saved-lms-file-store";
import { getCurrentBaseUrl } from "@/services/api";
import { lookupSavedLmsFile } from "@/services/saved-lms-files";
import { downloadLmsResourceWithSession } from "@/services/lms-download";
import {
  createAttachmentPreview,
  pdfAttachmentPreviewsSupported,
} from "@/services/attachment-preview";
import { openLmsFileOutside } from "@/services/open-lms-file";
import {
  attachmentPreviewKind,
  attachmentPreviewKey,
  resolveAttachmentUrl,
} from "@/utils/attachment-preview";
import { Toast } from "@/components/shared/ui/molecules/toast";
import type { AttachmentPreview, LmsAttachment } from "@/types";
export function LmsAttachmentCard({
  attachment,
  color,
  scrollOffset = 0,
  previewHeight = 220,
  kindHint,
  row = false,
  onRemove,
  removing = false,
}: {
  attachment: LmsAttachment;
  color: string;
  scrollOffset?: number;
  previewHeight?: number;
  kindHint?: "pdf" | "image";
  /** A plain line in a list, which loads no preview. */
  row?: boolean;
  /** Shows a bin in place of the open icon. */
  onRemove?: () => void;
  removing?: boolean;
}) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const scope = useLmsAttachmentScope();
  const kind =
    kindHint || attachmentPreviewKind(attachment.name, attachment.url);
  const target = resolveAttachmentUrl(attachment.url, getCurrentBaseUrl());
  const absoluteUrl = target?.url || "";
  const isLms = target?.isLms ?? false;
  const key = attachmentPreviewKey(scope || "", absoluteUrl);
  const saved = useSavedLmsFileStore((state) => state.records[key]);
  const [preview, setPreview] = useState<AttachmentPreview | null>(null),
    [busy, setBusy] = useState(false);
  const [top, setTop] = useState<number | null>(null);
  const ref = useRef<ComponentRef<typeof View>>(null);
  const { height } = useWindowDimensions();
  const requested = useRef(false);
  useEffect(() => {
    if (scope !== null && isLms) void lookupSavedLmsFile(key);
  }, [key, scope, isLms]);
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      ref.current?.measureInWindow((_x, y) => setTop(y + scrollOffset)),
    );
    return () => cancelAnimationFrame(frame);
  }, [attachment.url]);
  const visible =
    top !== null &&
    top - scrollOffset <= height + 250 &&
    top - scrollOffset >= -previewHeight - 250;
  useEffect(() => {
    if (row || requested.current || !visible || scope === null || !isLms) return;
    if (!kind || (kind === "pdf" && !pdfAttachmentPreviewsSupported)) return;
    requested.current = true;
    let cancelled = false;
    void (async () => {
      if (kind === "pdf") {
        const result = await createAttachmentPreview(
          absoluteUrl,
          attachment.name,
          scope,
        );
        if (!cancelled) setPreview(result);
      } else {
        const result = await downloadLmsResourceWithSession(
          absoluteUrl,
          attachment.name,
          { destination: "preview-cache", maxBytes: 25 * 1024 * 1024 },
        );
        if (result.success && !cancelled)
          setPreview({
            uri: result.uri,
            width: 640,
            height: 480,
            updatedAt: Date.now(),
          });
      }
    })();
    return () => {
      cancelled = true;
      requested.current = false;
    };
  }, [
    absoluteUrl,
    attachment.name,
    height,
    kind,
    previewHeight,
    row,
    scope,
    visible,
    isLms,
  ]);
  const open = async () => {
    if (busy) return;
    if (!target) {
      Toast.show("Could not open link", { type: "error" });
      return;
    }
    if (!isLms) {
      try {
        await Linking.openURL(absoluteUrl);
      } catch {
        Toast.show("Could not open link", { type: "error" });
      }
      return;
    }
    if (
      kind === "image" ||
      (kind === "pdf" && pdfAttachmentPreviewsSupported)
    ) {
      router.push({
        pathname: "/lms-file",
        params: { url: absoluteUrl, name: attachment.name, kind: kind, color },
      });
      return;
    }
    setBusy(true);
    try {
      await openLmsFileOutside(absoluteUrl, attachment.name);
    } catch (error) {
      Toast.show(
        error instanceof Error ? error.message : "Could not open file",
        { type: "error" },
      );
    } finally {
      setBusy(false);
    }
  };
  const isSaved = saved && saved.location !== "preview-cache";
  if (row) {
    const look = moduleLook(kind === "image" ? "image" : "resource", isDark);
    return (
      <Pressable
        accessibilityRole="button" accessibilityLabel={`Open ${attachment.name}`} onPress={() => void open()}
        className="flex-row items-center gap-3 px-3.5 py-2.5 active:opacity-60"
      >
        <IconTile icon={look.icon} color={look.color} />
        <Text className="flex-1 text-[15px] font-medium leading-5" numberOfLines={2} style={{ color: theme.text }}>{attachment.name}</Text>
        {busy ? <ActivityIndicator size="small" color={theme.textSecondary} /> : isSaved ? <Ionicons accessibilityLabel="Saved" name="checkmark-circle" size={18} color={theme.textSecondary} /> : null}
      </Pressable>
    );
  }
  return (
    <View
      ref={ref}
      onLayout={() =>
        ref.current?.measureInWindow((_x, y) => setTop(y + scrollOffset))
      }
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${attachment.name}`}
        onPress={() => void open()}
        className="overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: theme.backgroundSecondary,
          borderColor: theme.border,
        }}
      >
        {preview && (
          <View
            className="overflow-hidden border-b bg-white"
            style={{ height: previewHeight, borderColor: theme.border }}
          >
            <Image
              source={{ uri: preview.uri }}
              contentFit={kind === "pdf" ? "cover" : "contain"}
              contentPosition="top"
              style={{ width: "100%", height: "100%" }}
              alt={`${attachment.name} first page preview`}
              accessibilityLabel={`${attachment.name} first page preview`}
            />
          </View>
        )}
        <View className="min-h-16 flex-row items-center gap-3 px-3.5 py-3">
          <View
            className="h-9 w-9 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${color}18` }}
          >
            <Ionicons
              name={
                kind === "image" ? "image-outline" : "document-text-outline"
              }
              size={20}
              color={color}
            />
          </View>
          <Text
            className="flex-1 text-[13px] font-medium leading-5"
            style={{ color: theme.text }}
            numberOfLines={2}
          >
            {attachment.name}
          </Text>
          {busy || removing ? (
            <ActivityIndicator color={color} />
          ) : onRemove ? (
            <View className="w-7" />
          ) : (
            <Ionicons
              name={
                isSaved
                  ? "checkmark-circle-outline"
                  : "open-outline"
              }
              size={19}
              color={
                isSaved
                  ? color
                  : theme.textSecondary
              }
            />
          )}
        </View>
      </Pressable>
      {/* Beside the card's own button, not inside it, so screen readers reach both. */}
      {onRemove && !busy && !removing && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${attachment.name}`}
          onPress={onRemove}
          className="absolute bottom-0 right-0 h-16 w-14 items-center justify-center active:opacity-60"
        >
          <Ionicons name="trash-outline" size={19} color={theme.textSecondary} />
        </Pressable>
      )}
    </View>
  );
}
