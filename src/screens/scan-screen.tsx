import { Toast } from "@/components/shared/ui/molecules/toast";
import { Text } from "@/components/ui/text";
import { Colors } from "@/constants/theme";
import { FilteredPage, usePageImage, type FilterUniforms } from "@/scan/filtered-page";
import { FIRST_FILTER, SCAN_FILTERS, type ScanFilterId } from "@/scan/filters";
import { deletePages, saveScan } from "@/scan/save-scan";
import { useScanStore } from "@/scan/scan-store";
import scanner from "@/scan/scanner-native";
import { haptic } from "@/utils/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, ScrollView, View } from "react-native";
import Animated, { Easing, FadeIn, FadeInDown, FadeInUp, useDerivedValue, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const PAGE_LIMIT = 20;
const PREVIEW_SIDE = 1600;
const THUMB_SIDE = 260;
const THUMB = { width: 58, height: 74 };

function ScannedPage({ uri, width, height, uniforms }: {
  uri: string; width: number; height: number; uniforms: SharedValue<FilterUniforms>;
}) {
  const [failed, setFailed] = useState(false);
  const image = usePageImage(uri, PREVIEW_SIDE, () => setFailed(true));
  if (!image) {
    return (
      <View className="items-center justify-center" style={{ width, height }}>
        {failed ? <Text className="text-sm" style={{ color: Colors.dark.textSecondary }}>Could not show this page</Text>
          : <ActivityIndicator color={Colors.accent} />}
      </View>
    );
  }
  const scale = Math.min((width - 40) / image.page.width(), height / image.page.height());
  const size = { width: image.page.width() * scale, height: image.page.height() * scale };
  return (
    <View className="items-center justify-center" style={{ width, height }}>
      <Animated.View entering={FadeIn.duration(260)} style={{ ...size, borderRadius: 6, overflow: "hidden" }}>
        <FilteredPage image={image} {...size} uniforms={uniforms} />
      </Animated.View>
    </View>
  );
}

function FilterRow({ uri, chosen, disabled, onChoose }: {
  uri: string; chosen: ScanFilterId; disabled: boolean; onChoose: (filter: ScanFilterId) => void;
}) {
  const image = usePageImage(uri, THUMB_SIDE, () => undefined);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingVertical: 4 }}>
      {SCAN_FILTERS.map(({ id, label }) => {
        const selected = id === chosen;
        return (
          <Pressable
            key={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled }}
            disabled={disabled} onPress={() => onChoose(id)} className="items-center gap-1.5"
          >
            <View className="rounded-xl p-[2px]" style={{ borderWidth: 2, borderColor: selected ? Colors.accent : "transparent" }}>
              <View className="overflow-hidden rounded-lg" style={{ ...THUMB, backgroundColor: Colors.gray[900] }}>
                {image && <FilteredPage image={image} {...THUMB} uniforms={{ before: id, after: id, progress: 1 }} />}
              </View>
            </View>
            <Text className="text-[12px] font-medium" style={{ color: selected ? Colors.accent : Colors.dark.textSecondary }}>{label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Opens Google's scanner over a black page, then shows the scanned pages with Bunkialo's own filters. */
export default function ScanScreen({ assignmentId, title, maxBytes }: {
  assignmentId: string; title: string; maxBytes: number | null;
}) {
  const insets = useSafeAreaInsets();
  const [uris, setUris] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [filter, setFilter] = useState<ScanFilterId>(FIRST_FILTER);
  const [saving, setSaving] = useState(false);
  const opened = useRef(false);
  const pages = useRef<string[]>([]);

  const before = useSharedValue<number>(FIRST_FILTER);
  const after = useSharedValue<number>(FIRST_FILTER);
  const progress = useSharedValue(1);
  const uniforms = useDerivedValue(() => ({ before: before.get(), after: after.get(), progress: progress.get() }));

  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    void (async () => {
      try {
        const scanned = (await scanner?.scan(PAGE_LIMIT)) ?? [];
        if (!scanned.length) return router.back();
        pages.current = scanned;
        setUris(scanned);
      } catch {
        Toast.show("The scanner could not open. Check Google Play services and your connection.", { type: "error" });
        router.back();
      }
    })();
  }, []);

  useEffect(() => () => deletePages(pages.current), []);

  const choose = useCallback((next: ScanFilterId) => {
    haptic("selection");
    before.set(after.get());
    after.set(next);
    progress.set(0);
    progress.set(withTiming(1, { duration: 280, easing: Easing.out(Easing.quad) }));
    setFilter(next);
  }, [after, before, progress]);

  const finish = async () => {
    setSaving(true);
    try {
      const file = await saveScan({ uris, filter, title, maxBytes });
      useScanStore.setState({ scan: { assignmentId, file } });
      router.back();
    } catch (error) {
      setSaving(false);
      Toast.show(error instanceof Error ? error.message : "Could not make the PDF", { type: "error" });
    }
  };

  if (!uris.length) return <View className="flex-1 bg-black" />;
  return (
    <View className="flex-1 bg-black" style={{ paddingTop: insets.top, paddingBottom: Math.max(16, insets.bottom) }}>
      <Animated.View entering={FadeIn.duration(260)} style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, height: 56 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Discard scan" disabled={saving} onPress={() => router.back()} className="h-11 w-11 items-center justify-center active:opacity-60">
          <Ionicons name="close" size={23} color={Colors.dark.text} />
        </Pressable>
        <Text className="flex-1 text-center text-[15px] font-semibold" style={{ color: Colors.dark.text }}>
          {uris.length === 1 ? "1 page" : `Page ${index + 1} of ${uris.length}`}
        </Text>
        <View className="w-11" />
      </Animated.View>
      <Animated.View
        entering={FadeInUp.duration(340).easing(Easing.out(Easing.cubic))} style={{ flex: 1, marginVertical: 8 }}
        onLayout={({ nativeEvent: { layout } }) => setArea({ width: layout.width, height: layout.height })}
      >
        {area.width > 0 && (
          <FlatList
            data={uris} keyExtractor={(uri) => uri} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
            windowSize={3} initialNumToRender={1} maxToRenderPerBatch={1}
            getItemLayout={(_, item) => ({ length: area.width, offset: area.width * item, index: item })}
            onMomentumScrollEnd={({ nativeEvent }) => setIndex(Math.round(nativeEvent.contentOffset.x / area.width))}
            renderItem={({ item }) => <ScannedPage uri={item} {...area} uniforms={uniforms} />}
          />
        )}
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(80).duration(340).easing(Easing.out(Easing.cubic))} style={{ gap: 14 }}>
        <FilterRow uri={uris[0]} chosen={filter} disabled={saving} onChoose={choose} />
        <Pressable
          accessibilityRole="button" accessibilityLabel="Done" disabled={saving} onPress={() => void finish()}
          className="mx-5 min-h-[54px] items-center justify-center rounded-2xl active:opacity-80" style={{ backgroundColor: Colors.accent }}
        >
          {saving ? <ActivityIndicator color={Colors.black} /> : <Text className="text-[15px] font-bold" style={{ color: Colors.black }}>Done</Text>}
        </Pressable>
      </Animated.View>
    </View>
  );
}
