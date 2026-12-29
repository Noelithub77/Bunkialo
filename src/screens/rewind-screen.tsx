import { rewindPages } from "@/components/rewind/pages";
import { Story } from "@/components/rewind/story";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { useRewindFonts } from "@/components/rewind/use-rewind-fonts";
import { PillButton } from "@/components/ui/pill-button";
import { useRewind } from "@/hooks/use-rewind";
import { sharePicture } from "@/services/share-picture";
import { useRewindStore } from "@/stores/rewind-store";
import { haptic } from "@/utils/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { SafeAreaView } from "react-native-safe-area-context";

const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

/** Rewind is black in light mode too, because its scenes are made of light. */
export default function RewindScreen() {
  const [now] = useState(() => new Date());
  const { rewind, termId, state, retry } = useRewind(now);
  const [{ index, from }, setPlace] = useState<{ index: number; from: number | null }>({ index: 0, from: null });
  const card = useRef<ComponentRef<typeof View>>(null);
  const markSeen = useRewindStore((store) => store.markSeen);

  useEffect(() => {
    if (state === "ready" && termId) markSeen(termId);
  }, [state, termId, markSeen]);

  const fontsReady = useRewindFonts();
  const pages = useMemo(() => (rewind ? rewindPages(rewind) : []), [rewind]);
  const page = pages[Math.min(index, pages.length - 1)];

  const step = (by: 1 | -1) => {
    const next = index + by;
    if (next < 0 || next >= pages.length) return;
    haptic("selection");
    setPlace({ index: next, from: index });
  };

  const share = () => {
    if (!page) return;
    void sharePicture(card, "bunkialo-rewind", `Bunkialo Rewind: ${page.title}`)
      .catch(() => Toast.show("Could not share the picture", { type: "error" }));
  };

  return (
    <SafeAreaView className="flex-1 bg-black">
      <StatusBar style="light" />
      <View className="mx-auto w-full max-w-xl flex-1 px-3 pb-4 pt-3">
        <View className="flex-row items-center gap-3 px-1">
          <View className="flex-1 flex-row gap-1">
            {pages.map(({ key }, position) => (
              <View key={key} className="h-[3px] flex-1 rounded-full" style={{ backgroundColor: position <= index ? "#FAFAFA" : "#3A3A3A" }} />
            ))}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} hitSlop={8} className="h-10 w-10 items-center justify-center active:opacity-60">
            <Ionicons name="close" size={24} color="#FAFAFA" />
          </Pressable>
        </View>

        {page && fontsReady ? (
          <>
            <View className="flex-1">
              <Story ref={card} page={page} before={from === null ? null : pages[from] ?? null} />
              <View className="absolute inset-0 flex-row">
                <Pressable accessibilityRole="button" accessibilityLabel="Previous" className="flex-1" onPress={() => step(-1)} />
                <Pressable accessibilityRole="button" accessibilityLabel="Next" className="flex-[2]" onPress={() => step(1)} />
              </View>
            </View>
            <PillButton label="Share" icon="share-social-outline" onPress={share} className="mx-1 mt-3" />
          </>
        ) : (
          <View className="flex-1 items-center justify-center gap-4 px-8">
            {state === "loading" || page ? <ActivityIndicator accessibilityLabel="Loading your semester" color="#FFC562" size="large" /> : (
              <Text className="text-center text-[17px] font-semibold" style={{ color: "#FAFAFA" }}>
                {state === "failed" ? "Could not load last semester" : "No finished semester yet"}
              </Text>
            )}
            {state === "failed" ? <PillButton label="Try again" icon="refresh" onPress={retry} className="w-40" /> : null}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}
