import { useState, type ComponentRef, type Ref } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/text";
import Animated, { FadeInDown } from "react-native-reanimated";
import { NOTE_FONT, TITLE_FONT } from "./font-files";
import type { RewindPage } from "./pages";
import { Stage } from "./stage";

const TOP = 34;
const WORDS = 150;

/** One page. The view around the picture and words is what gets shared, so it holds no buttons. */
export function Story({ page, before, ref }: { page: RewindPage; before: RewindPage | null; ref: Ref<ComponentRef<typeof View>> }) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  return (
    <View
      ref={ref} collapsable={false} className="flex-1 overflow-hidden rounded-[26px] bg-black"
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: Math.round(layout.width), height: Math.round(layout.height) })}
    >
      {size ? <Stage scene={page.scene} before={before?.scene ?? null} {...size} top={TOP} words={WORDS} /> : null}
      <Animated.View
        key={page.key} entering={FadeInDown.duration(400).delay(before ? 350 : 700)}
        accessible accessibilityLabel={`${page.title}. ${page.note}`} accessibilityLiveRegion="polite"
        style={{ position: "absolute", left: 24, right: 24, bottom: 42, height: WORDS - 42 }}
      >
        <Text numberOfLines={2} adjustsFontSizeToFit className="text-[31px] leading-[36px]" style={{ color: "#FAFAFA", fontFamily: TITLE_FONT, letterSpacing: -0.5 }}>{page.title}</Text>
        {page.note ? <Text numberOfLines={2} className="mt-1 text-[17px] leading-[24px]" style={{ color: "#CFCBC6", fontFamily: NOTE_FONT }}>{page.note}</Text> : null}
      </Animated.View>
      <Text className="absolute bottom-3.5 left-6 text-[13px]" style={{ color: "#8A8A8A", fontFamily: TITLE_FONT }}>Bunkialo Rewind</Text>
    </View>
  );
}
