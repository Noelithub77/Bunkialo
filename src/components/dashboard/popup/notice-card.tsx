import Ionicons from "@expo/vector-icons/Ionicons";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/text";
import { PillButton } from "@/components/ui/pill-button";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { PopupNotice } from "@/types";
import { SpotlightHero } from "./spotlight-hero";

function NoticePage({ popup, isDark }: { popup: PopupNotice; isDark: boolean }) {
  const theme = isDark ? Colors.dark : Colors.light;
  const CustomContent = popup.customContent;
  const Banner = popup.banner;

  return (
    <View>
      {Banner ? <Banner /> : <SpotlightHero popup={popup} isDark={isDark} />}
      <View className="gap-2.5 px-5 pb-2">
        <Text
          className="text-[23px] font-bold leading-7 tracking-tight"
          style={{ color: theme.text }}
        >
          {popup.title}
        </Text>
        {CustomContent ? (
          <CustomContent popup={popup} />
        ) : (
          <Text
            className="text-[14px] leading-5"
            style={{ color: theme.textSecondary, opacity: 0.85 }}
          >
            {popup.description}
          </Text>
        )}
      </View>
    </View>
  );
}

/** A notice with its buttons. The caller places it on the screen. */
export function NoticeCard({ popup, onCta, onClose }: {
  popup: PopupNotice;
  onCta?: () => void;
  onClose: () => void;
}) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const CtaButton = popup.ctaButton;

  return (
    <View
      testID="announcement-panel"
      accessibilityLabel={popup.title}
      className="w-full shrink overflow-hidden rounded-3xl border"
      style={{
        backgroundColor: theme.sheet,
        borderColor: theme.sheetBorder,
        shadowColor: Colors.black,
        shadowOffset: { width: 0, height: 20 },
        shadowOpacity: isDark ? 0.5 : 0.16,
        shadowRadius: 40,
        elevation: 16,
      }}
    >
      <ScrollView className="shrink" bounces={false}>
        <NoticePage popup={popup} isDark={isDark} />
      </ScrollView>

      <View className="gap-1 px-5 pt-4" style={{ paddingBottom: 16 }}>
        {onCta && CtaButton ? <CtaButton onPress={onCta} /> : onCta ? (
          <PillButton variant={popup.ctaTint ? "tint" : "accent"} label={popup.ctaLabel ?? "Open"} icon={popup.ctaIcon} onPress={onCta} />
        ) : null}
        {popup.secondaryCta ? (
          <PillButton
            variant="soft"
            accessibilityRole="link"
            className="mt-1.5"
            label={popup.secondaryCta.label}
            icon={popup.secondaryCta.icon}
            onPress={() => {
              if (popup.secondaryCta) void Linking.openURL(popup.secondaryCta.url);
              onClose();
            }}
          />
        ) : null}
        {popup.closeButton ? null : (
          <PillButton variant="ghost" label="Got it" onPress={onClose} />
        )}
      </View>

      {popup.closeButton ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={8}
          onPress={onClose}
          className="absolute right-3.5 top-3.5 h-8 w-8 items-center justify-center rounded-full active:opacity-70"
          style={{ backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }}
        >
          <Ionicons name="close" size={18} color={theme.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}
