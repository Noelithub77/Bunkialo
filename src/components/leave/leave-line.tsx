import { MARK_SIZE, StatusLine, StatusMark } from "@/components/dashboard/status-line";
import { Colors } from "@/constants/theme";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useAttendanceUIStore } from "@/stores/attendance-ui-store";
import { useDashboardStore } from "@/stores/dashboard-store";
import { useLeaveStore } from "@/stores/leave-store";
import { currentLeaves, dayLabel, requestTrip, reviewProgress, timeLabel } from "@/utils/leave";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, type ReactNode } from "react";
import { AppState, View } from "react-native";
import { Text } from "@/components/ui/text";
import Svg, { Circle } from "react-native-svg";
import { openGate } from "./gate";
import { REVIEWERS } from "./reviewers";
import { useTicketColors } from "./ticket";
import { useReviewerMail } from "./use-reviewer-mail";

const SIZE = MARK_SIZE;
const LINE = 2.5;
const RADIUS = (SIZE - LINE) / 2;
const AROUND = 2 * Math.PI * RADIUS;
/** With no leave on its way, one check now and then finds one sent from the website. */
const IDLE_MS = 6 * 60 * 60_000;
const WEB_LIVE_MS = 5 * 60_000;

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

/** The leave on its way, on the dashboard: who has it now with a way to write to them, or Scan once everyone has agreed. */
export function LeaveLine({ now }: { now: Date }) {
  const { dark, good, bad } = useTicketColors();
  const requests = useLeaveStore((state) => state.requests);
  const longLeaveDays = useLeaveStore((state) => state.longLeaveDays);

  useFocusEffect(useCallback(() => {
    const check = () => {
      const saved = useLeaveStore.getState();
      const live = currentLeaves(saved.requests, saved.longLeaveDays, Date.now()).length > 0;
      if (process.env.EXPO_OS === "web") {
        // Leaves arrive with each sync. One on its way is worth a sync of its own, which the dashboard shares.
        if (live && Date.now() - (saved.lastSyncAt ?? 0) > WEB_LIVE_MS) void useDashboardStore.getState().fetchDashboard({ silent: true });
        return;
      }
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
  const mail = useReviewerMail(leave?.request, leave?.state);
  if (!leave) return null;

  const { request, state } = leave;
  const { exitAt, returnAt } = requestTrip(request);
  const { reviewers, agreed } = reviewProgress(request, state, longLeaveDays);
  const goes = `${dayLabel(exitAt)}, ${timeLabel(exitAt)}`;
  const person = (name: keyof typeof REVIEWERS) => `${name === "advisor" ? "your" : "the"} ${REVIEWERS[name]}`;
  const canScan = state.kind === "approved" || state.kind === "out";

  let mark: ReactNode = <StatusMark icon="checkmark" color={good} />;
  let [title, detail] = ["Leave approved", goes];
  if (state.kind === "out") {
    mark = <StatusMark icon="home" color={dark ? "#8AB8FF" : "#1D4ED8"} />;
    [title, detail] = [`Back by ${timeLabel(returnAt)}`, dayLabel(returnAt)];
  } else if (state.kind === "rejected") {
    mark = <StatusMark icon="close" color={bad} />;
    [title, detail] = [`${state.by === "advisor" ? "Your" : "The"} ${REVIEWERS[state.by]} said no`, `Leave on ${goes}`];
  } else if (state.kind === "review") {
    mark = <AgreedRing agreed={agreed} of={reviewers.length} />;
    [title, detail] = [state.waiting ? `With ${person(state.waiting)}` : "Leave sent", `Leave on ${goes}`];
  }

  return (
    <View className="mt-2.5">
      <StatusLine
        mark={mark} title={title} detail={detail} opens="Leave"
        action={canScan ? { label: "Scan", hint: "Scan at the gate", icon: "qr-code-outline", onPress: openGate }
          : mail && { label: "Mail", hint: mail.label, icon: "mail-outline", quiet: true, onPress: mail.open }}
        onPress={() => {
          useAttendanceUIStore.getState().setActiveTab("leave");
          router.push("/(tabs)/attendance");
        }}
      />
      {mail?.picker}
    </View>
  );
}
