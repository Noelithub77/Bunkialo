import { StatusMark } from "@/components/dashboard/status-line";
import { PopupSheet, SheetIconButton } from "@/components/ui/popup-sheet";
import { toneInk } from "@/components/wifix/connection-status";
import { describeEvent, eventDays, type EventRow } from "@/components/wifix/wifix-event";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { wifixDebugLog } from "@/services/wifix/debug-log";
import { useWifixLogStore } from "@/stores/wifix-log-store";
import { clockText, nowMinute } from "@/utils/clock";
import { copyText } from "@/utils/copy-text";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "@/components/ui/text";

const DAY_MS = 86_400_000;

const dayName = (at: number) => {
  const day = new Date(at).toDateString();
  if (day === new Date().toDateString()) return "Today";
  if (day === new Date(Date.now() - DAY_MS).toDateString()) return "Yesterday";
  return new Date(at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
};

const copyLooks = {
  idle: { icon: "copy-outline", label: "Copy the full log" },
  copied: { icon: "checkmark", label: "Full log copied" },
  failed: { icon: "alert-outline", label: "Couldn’t copy the log" },
} as const;

/** Answers on the button itself, because a toast would sit behind the sheet. */
function CopyButton() {
  const [look, setLook] = useState<keyof typeof copyLooks>("idle");
  const copy = async () => {
    const copied = await wifixDebugLog().then(copyText).catch(() => false);
    setLook(copied ? "copied" : "failed");
    setTimeout(() => setLook("idle"), 2000);
  };
  return <SheetIconButton {...copyLooks[look]} onPress={() => void copy()} />;
}

function Row({ row: { event, times }, last, theme }: { row: EventRow; last: boolean; theme: typeof Colors.light }) {
  const words = describeEvent(event);
  if (!words) return null;
  return (
    <View className="flex-row gap-3">
      <View className="items-center">
        <StatusMark icon={words.icon} color={toneInk(theme, words.tone)} />
        {!last && <View className="my-1 w-px flex-1" style={{ backgroundColor: theme.border }} />}
      </View>
      <View className="flex-1 pb-5">
        <View className="flex-row items-baseline gap-3">
          <Text className="flex-1 text-[15px] font-semibold" style={{ color: theme.text }}>{words.title}</Text>
          <Text className="text-[12.5px]" style={{ color: theme.textSecondary }}>{clockText(nowMinute(new Date(event.at)))}</Text>
        </View>
        <Text className="mt-0.5 text-[13px] leading-[18px]" style={{ color: theme.textSecondary }}>
          {words.why}{times > 1 ? ` ${times}\u00a0times in a row.` : ""}
        </Text>
      </View>
    </View>
  );
}

/** What WiFix did and why, in plain words. The copy button takes the technical log instead. */
export function WifixLogModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const days = eventDays(useWifixLogStore((state) => state.events));
  return (
    <PopupSheet visible={visible} onClose={onClose} title="Connection logs" action={<CopyButton />}>
      {days.length === 0 ? (
        <Text className="py-12 text-center text-[14px]" style={{ color: theme.textSecondary }}>Sign-ins and problems will show up here.</Text>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          {days.map(({ day, rows }) => (
            <View key={day}>
              <Text accessibilityRole="header" className="mb-3 text-[13px] font-medium" style={{ color: theme.textSecondary }}>{dayName(day)}</Text>
              {rows.map((row, index) => <Row key={`${row.event.at}-${row.event.event}`} row={row} last={index === rows.length - 1} theme={theme} />)}
            </View>
          ))}
        </ScrollView>
      )}
    </PopupSheet>
  );
}
