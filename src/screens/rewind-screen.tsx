import { RewindPage, rewindPages } from "@/components/rewind/rewind-pages";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { Container } from "@/components/ui/container";
import { PillButton } from "@/components/ui/pill-button";
import { SheetIconButton } from "@/components/ui/popup-sheet";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useRewind } from "@/hooks/use-rewind";
import { sharePicture } from "@/services/share-picture";
import { useRewindStore } from "@/stores/rewind-store";
import { haptic } from "@/utils/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, Text, View } from "react-native";

export default function RewindScreen() {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [now] = useState(() => new Date());
  const rewind = useRewind(now);
  const [index, setIndex] = useState(0);
  const card = useRef<ComponentRef<typeof View>>(null);
  const markSeen = useRewindStore((state) => state.markSeen);
  const finishedTerm = rewind?.finished ? rewind.term.id : null;

  useEffect(() => {
    if (finishedTerm) markSeen(finishedTerm);
  }, [finishedTerm, markSeen]);

  const pages = rewind ? rewindPages(rewind) : [];
  const page = pages[Math.min(index, pages.length - 1)];

  const step = (by: 1 | -1) => {
    const next = index + by;
    if (next < 0 || next >= pages.length) return;
    haptic("selection");
    setIndex(next);
  };

  const share = () => {
    if (!page) return;
    void sharePicture(card, "bunkialo-rewind", `Bunkialo Rewind: ${page.label}`)
      .catch(() => Toast.show("Could not share the picture", { type: "error" }));
  };

  return (
    <Container>
      <View className="mx-auto w-full max-w-xl flex-1 px-4 pb-4 pt-3">
        <View className="flex-row items-center gap-3">
          <SheetIconButton icon="close" label="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
          <Text accessibilityRole="header" className="text-[22px] font-bold tracking-tight" style={{ color: theme.text }}>Bunkialo Rewind</Text>
        </View>

        {rewind && page ? (
          <>
            <View className="mt-4 flex-row gap-1.5">
              {pages.map(({ key }, position) => (
                <View key={key} className="h-1 flex-1 rounded-full" style={{ backgroundColor: position <= index ? theme.text : theme.border }} />
              ))}
            </View>
            <View className="mt-4 flex-1">
              <View ref={card} collapsable={false} className="flex-1">
                <RewindPage page={page} rewind={rewind} />
              </View>
              <View className="absolute inset-0 flex-row">
                <Pressable accessibilityRole="button" accessibilityLabel="Previous" className="flex-1" onPress={() => step(-1)} />
                <Pressable accessibilityRole="button" accessibilityLabel="Next" className="flex-[2]" onPress={() => step(1)} />
              </View>
            </View>
            <PillButton label="Share" icon="share-social-outline" onPress={share} className="mt-4" />
          </>
        ) : (
          <View className="flex-1 items-center justify-center gap-3 px-8">
            <Ionicons name="play-back-circle-outline" size={44} color={theme.textSecondary} />
            <Text className="text-center text-[17px] font-semibold" style={{ color: theme.text }}>Not enough classes yet</Text>
            <Text className="text-center text-sm" style={{ color: theme.textSecondary }}>Come back after your first week.</Text>
          </View>
        )}
      </View>
    </Container>
  );
}
