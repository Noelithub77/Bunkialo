import { useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LIVE_UPDATES_NOTICE } from "@/data/popups";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLiveUpdatesSwitch } from "@/hooks/use-live-updates-switch";
import { isLiveBarOn } from "@/utils/live-updates/is-on";
import LiveUpdates from "@/utils/live-updates/native";
import { NoticeCard } from "./notice-card";

/** The live updates popup, opened from Settings. Mount it only while it is open. */
export function LiveUpdatesInfo({ onClose }: { onClose: () => void }) {
  const [isOn] = useState(isLiveBarOn);
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const openSwitch = useLiveUpdatesSwitch(!isOn, onClose);
  if (!LIVE_UPDATES_NOTICE) return null;

  const notice = isOn
    ? { ...LIVE_UPDATES_NOTICE, description: "This is on. You can change it in the page that opens." }
    : LIVE_UPDATES_NOTICE;
  const openSettings = () => {
    if (!isOn) return void openSwitch();
    LiveUpdates?.openPromotionSettings();
    onClose();
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View
        className="flex-1 items-center justify-center px-4"
        style={{
          paddingTop: insets.top + 16,
          paddingBottom: Math.max(16, insets.bottom),
          backgroundColor: isDark ? "rgba(0,0,0,0.64)" : "rgba(32,23,14,0.36)",
        }}
      >
        <Pressable className="absolute inset-0" accessible={false} onPress={onClose} />
        <View className="w-full max-w-[420px] shrink">
          <NoticeCard popup={notice} onCta={openSettings} onClose={onClose} />
        </View>
      </View>
    </Modal>
  );
}
