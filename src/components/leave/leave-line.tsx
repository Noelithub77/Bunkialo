import { Colors } from "@/constants/theme";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useAttendanceUIStore } from "@/stores/attendance-ui-store";
import { useLeaveStore } from "@/stores/leave-store";
import { currentLeaves, dayLabel, requestTrip, reviewProgress, timeLabel } from "@/utils/leave";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, type ReactNode } from "react";
import { AppState, Pressable, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { openGate } from "./gate";
import { REVIEWERS } from "./reviewers";
import { useTicketColors } from "./ticket";

const SIZE = 38;
const LINE = 2.5;
const RADIUS = (SIZE - LINE) / 2;
const AROUND = 2 * Math.PI * RADIUS;
/** With no leave on its way, one check now and then finds one sent from the website. */
const IDLE_MS = 6 * 60 * 60_000;

/** How many of the people who decide have agreed. */
function AgreedRing({ agreed, of }: { agreed: number; of: number }) {
  const { theme, dark } = useTicketColors();
  return (
    <View className="items-center justify-center" style={{ width: SIZE, height: SIZE }}>
      <Svg width={SIZE} height={SIZE} style={{ position: "absolute" }}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={theme.text} strokeOpacity={dark ? 0.16 : 0.1} strokeWidth={LINE} fill="none" />
        {agreed > 0 && (
          <Circle
            cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={Colors.accent} strokeWidth={LINE} strokeLinecap="round" fill="none"
            strokeDasharray={[AROUND * agreed / of, AROUND]} transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        )}
      </Svg>
      <Text className="text-[12px] font-semibold" style={{ color: theme.text }}>{agreed}/{of}</Text>
    </View>
  );
}

const Mark = ({ icon, color }: { icon: "checkmark" | "home" | "close"; color: string }) => (
  <View className="items-center justify-center rounded-full" style={{ width: SIZE, height: SIZE, backgroundColor: `${color}24` }}>
    <Ionicons name={icon} size={18} color={color} />
  </View>
);

/** The leave on its way, on the dashboard: who has it now, or Scan once everyone has agreed. */
export function LeaveLine({ now }: { now: Date }) {
  const { theme, dark, good, bad } = useTicketColors();
  const requests = useLeaveStore((state) => state.requests);
  const longLeaveDays = useLeaveStore((state) => state.longLeaveDays);

  useFocusEffect(useCallback(() => {
    const check = () => {
      const saved = useLeaveStore.getState();
      const live = currentLeaves(saved.requests, saved.longLeaveDays, Date.now()).length > 0;
      const first = saved.lastSyncAt === null && !saved.failed && useAttendanceStore.getState().lastSyncTime !== null;
      if (live || first || (saved.lastSyncAt !== null && Date.now() - saved.lastSyncAt > IDLE_MS)) void saved.load();
    };
    check();
    const resumed = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => resumed.remove();
  }, []));

  const leave = useMemo(() => {
    const current = currentLeaves(requests, longLeaveDays, now.getTime());
    return current.find(({ state }) => state.kind !== "rejected") ?? current[0];
  }, [requests, longLeaveDays, now]);
  if (!leave) return null;

  const { request, state } = leave;
  const { exitAt, returnAt } = requestTrip(request);
  const { reviewers, agreed } = reviewProgress(request, state, longLeaveDays);
  const goes = `${dayLabel(exitAt)}, ${timeLabel(exitAt)}`;
  const person = (name: keyof typeof REVIEWERS) => `${name === "advisor" ? "your" : "the"} ${REVIEWERS[name]}`;
  const canScan = state.kind === "approved" || state.kind === "out";

  let mark: ReactNode = <Mark icon="checkmark" color={good} />;
  let [title, detail] = ["Leave approved", goes];
  if (state.kind === "out") {
    mark = <Mark icon="home" color={dark ? "#8AB8FF" : "#1D4ED8"} />;
    [title, detail] = [`Back by ${timeLabel(returnAt)}`, dayLabel(returnAt)];
  } else if (state.kind === "rejected") {
    mark = <Mark icon="close" color={bad} />;
    [title, detail] = [`${state.by === "advisor" ? "Your" : "The"} ${REVIEWERS[state.by]} said no`, `Leave on ${goes}`];
  } else if (state.kind === "review") {
    mark = <AgreedRing agreed={agreed} of={reviewers.length} />;
    [title, detail] = [state.waiting ? `With ${person(state.waiting)}` : "Leave sent", `Leave on ${goes}`];
  }

  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${title}, ${detail}`} accessibilityHint="Opens Leave"
      onPress={() => {
        useAttendanceUIStore.getState().setActiveTab("leave");
        router.push("/(tabs)/attendance");
      }}
      className="mt-2.5 flex-row items-center gap-3 rounded-full border py-2 pl-2.5 active:opacity-80"
      style={{ borderColor: theme.border, backgroundColor: theme.background, paddingRight: canScan ? 8 : 16 }}
    >
      {mark}
      <View className="flex-1">
        <Text className="text-[15px] font-semibold" numberOfLines={1} style={{ color: theme.text }}>{title}</Text>
        <Text className="text-[12.5px]" numberOfLines={1} style={{ color: theme.textSecondary }}>{detail}</Text>
      </View>
      {canScan ? (
        <Pressable
          accessibilityRole="button" accessibilityLabel="Scan at the gate" onPress={openGate} hitSlop={{ top: 8, bottom: 8, right: 8 }}
          className="h-10 flex-row items-center gap-2 rounded-full px-4 active:opacity-80" style={{ backgroundColor: Colors.accent }}
        >
          <Ionicons name="qr-code-outline" size={16} color={Colors.dark.onAmber} />
          <Text className="text-[14px] font-bold" style={{ color: Colors.dark.onAmber }}>Scan</Text>
        </Pressable>
      ) : <Ionicons name="chevron-forward" size={17} color={theme.textSecondary} />}
    </Pressable>
  );
}
