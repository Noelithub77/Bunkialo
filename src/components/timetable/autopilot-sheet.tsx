import { PopupSheet } from "@/components/ui/popup-sheet";
import { Text } from "@/components/ui/text";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { Colors } from "@/constants/theme";
import { useAutopilotAccess } from "@/hooks/use-autopilot";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { classSource } from "@/services/class-source";
import { useAutopilotStore } from "@/stores/autopilot-store";
import { leadText, LONGEST_LEAD_MINUTES, nextMorning } from "@/utils/autopilot";
import Autopilot from "@/utils/autopilot-native";
import { campusDate, campusMinute, DAY, MINUTE } from "@/utils/campus-day";
import { formatWeekday } from "@/utils/date-format";
import { requestNotificationPermissions } from "@/utils/notifications";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState, type ReactNode } from "react";
import { Pressable, Switch, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Svg, { Path, Rect } from "react-native-svg";
import { SunDial } from "./sun-dial";

/** "8:00", so the time keeps its width while the sun moves. */
const dialTime = (time: number) => {
  const minute = campusMinute(time);
  return { text: `${Math.floor(minute / 60) % 12 || 12}:${String(minute % 60).padStart(2, "0")}`, afternoon: minute >= 720 };
};

function dayWord(date: string, now: number) {
  if (date === campusDate(now)) return "Today";
  return date === campusDate(now + DAY) ? "Tomorrow" : formatWeekday(date);
}

function VibrateIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round">
      <Rect x={8} y={4} width={8} height={16} rx={2} />
      <Path d="M4.5 9v6M1.5 10.5v3M19.5 9v6M22.5 10.5v3" />
    </Svg>
  );
}

/** How early the phone wakes the student, and what it does through the day. */
export function AutopilotSheet({ onClose }: { onClose: () => void }) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const { enabled, leadMinutes, vibrateAfterBreaks, quietInClass, skippedDate, change } = useAutopilotStore();
  const { now, quiet, fullScreen } = useAutopilotAccess();
  const [classes] = useState(classSource);
  const [lead, setLead] = useState(leadMinutes);

  const morning = nextMorning({ ...classes, now }, lead);
  const day = morning ? dayWord(morning.date, now) : "";
  const isSkipped = morning !== null && morning.date === skippedDate;
  const wake = morning && dialTime(morning.start - lead * MINUTE);
  const before = isSkipped ? "No alarm" : `${leadText(lead)} before class`;

  const turn = async (on: boolean) => {
    if (on && !(await requestNotificationPermissions())) {
      Toast.show("Allow notifications for Bunkialo first", { type: "error" });
      return;
    }
    change({ enabled: on });
  };

  const switchFor = (label: string, on: boolean, onToggle: (on: boolean) => void, disabled = false) => (
    <Switch
      accessibilityLabel={label} value={on} onValueChange={onToggle} disabled={disabled}
      trackColor={{ false: theme.border, true: theme.amberInk }}
      thumbColor={on ? theme.background : Colors.white}
    />
  );
  const row = (icon: ReactNode, label: string, control: ReactNode, detail?: string) => (
    <View className="min-h-14 flex-row items-center gap-3.5 border-t" style={{ borderColor: theme.border, opacity: enabled ? 1 : 0.4 }}>
      {icon}
      <View className="flex-1 py-2">
        <Text className="text-[15px] font-semibold" style={{ color: theme.text }}>{label}</Text>
        {detail && <Text className="text-[12.5px]" style={{ color: theme.textSecondary }}>{detail}</Text>}
      </View>
      {control}
    </View>
  );
  const allow = (label: string, onPress?: () => void) => (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`Allow ${label}`} onPress={onPress} hitSlop={8}
      className="rounded-full px-4 py-2 active:opacity-70" style={{ backgroundColor: theme.amberSoft }}
    >
      <Text className="text-[13px] font-bold" style={{ color: theme.onAmber }}>Allow</Text>
    </Pressable>
  );

  return (
    <PopupSheet title="Autopilot" onClose={onClose} action={switchFor("Autopilot", enabled, (on) => void turn(on))}>
      <GestureHandlerRootView style={{ flexGrow: 0 }}>
        <SunDial
          lead={lead} disabled={!enabled}
          value={wake ? `${day}, ${wake.text}, ${before}` : before}
          earliest={morning ? dialTime(morning.start - LONGEST_LEAD_MINUTES * MINUTE).text : leadText(LONGEST_LEAD_MINUTES)}
          onDrag={setLead}
          onSettle={(next) => {
            setLead(next);
            change({ leadMinutes: next });
          }}
        >
          <Text className="text-[13.5px]" style={{ color: theme.textSecondary }}>{morning ? day : "No classes soon"}</Text>
          {wake && (
            <View className="flex-row items-baseline" style={{ opacity: isSkipped ? 0.35 : 1 }}>
              <Text className="text-[58px] font-bold leading-[66px] tracking-[-2px]" style={{ color: theme.text }}>{wake.text}</Text>
              {wake.afternoon && <Text className="ml-1.5 text-base font-semibold" style={{ color: theme.textSecondary }}>pm</Text>}
            </View>
          )}
          <Text className="text-[14.5px] font-semibold" style={{ color: isSkipped ? theme.textSecondary : theme.amberInk }}>{before}</Text>
        </SunDial>
      </GestureHandlerRootView>

      {morning && (
        <Pressable
          accessibilityRole="button" disabled={!enabled}
          onPress={() => change({ skippedDate: isSkipped ? null : morning.date })}
          className="mb-4 mt-2 min-h-10 justify-center self-center rounded-full border px-4 active:opacity-60"
          style={{ borderColor: theme.border, opacity: enabled ? 1 : 0.4 }}
        >
          <Text className="text-[13.5px] font-semibold" style={{ color: theme.text }}>
            {`${isSkipped ? "Ring" : "Skip"} ${day === "Today" || day === "Tomorrow" ? day.toLowerCase() : day}`}
          </Text>
        </Pressable>
      )}

      {enabled && !fullScreen && row(
        <Ionicons name="lock-open-outline" size={21} color={theme.amberInk} />,
        "Show on the lock screen",
        allow("showing on the lock screen", Autopilot?.openFullScreenSettings),
      )}
      {row(
        <VibrateIcon color={theme.amberInk} />,
        "Vibrate after long breaks",
        switchFor("Vibrate after long breaks", vibrateAfterBreaks, (on) => change({ vibrateAfterBreaks: on }), !enabled),
        "10 min before class",
      )}
      {row(
        <Ionicons name="moon-outline" size={21} color={isDark ? "#A9B8FF" : "#4F5FC4"} />,
        "Quiet in class",
        enabled && quietInClass && !quiet
          ? allow("Do Not Disturb access", Autopilot?.openQuietSettings)
          : switchFor("Quiet in class", quietInClass, (on) => change({ quietInClass: on }), !enabled),
      )}
    </PopupSheet>
  );
}
