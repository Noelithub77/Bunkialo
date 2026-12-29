import { PullRefresh } from "@/components/ui/pull-refresh";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { useDirectionalRefresh } from "@/hooks/use-directional-refresh";
import { useLeaveCalendar } from "@/hooks/use-leave-calendar";
import { useMinute } from "@/hooks/use-minute";
import { useLeaveStore } from "@/stores/leave-store";
import type { LeaveDetails, LeaveRequest, LeaveTrip } from "@/types";
import { haptic } from "@/utils/haptics";
import {
  currentLeaves, leaveErrorText, leaveState, missedClasses, monthLabel, nextWeekend, repeatTrip, requestTrip, tripNote,
} from "@/utils/leave";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/text";
import { LeaveSheet } from "./leave-sheet";
import { OldTicket } from "./old-ticket";
import { RequestTicket } from "./request-ticket";
import { Ticket, TripHeader, useTicketColors } from "./ticket";
import { TicketButton } from "./ticket-button";
import { WithdrawSheet } from "./withdraw-sheet";

const NO_DETAILS: LeaveDetails = { reason: "", destination: "", phone: "" };
const detailsOf = ({ reason, destination, phone }: LeaveDetails): LeaveDetails => ({ reason, destination, phone });

/** The leave on its way, or the next free weekend as a ticket, then every past leave with its Repeat stub. */
export function LeaveContent() {
  const { theme, line, bad } = useTicketColors();
  const { requests, longLeaveDays, details, lastSyncAt, loading, failed, load } = useLeaveStore();
  const calendar = useLeaveCalendar();
  const [now] = useMinute();
  const [draft, setDraft] = useState<{ trip: LeaveTrip; details: LeaveDetails } | null>(null);
  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const refresh = useDirectionalRefresh(() => load({ force: true }));

  useFocusEffect(useCallback(() => void load(), [load]));

  const { current, months, next } = useMemo(() => {
    const active = currentLeaves(requests, longLeaveDays, now.getTime());
    const old = requests.filter((request) => !active.some((leave) => leave.request === request))
      .sort((a, b) => requestTrip(b).exitAt - requestTrip(a).exitAt);
    const groups: { label: string; leaves: LeaveRequest[] }[] = [];
    for (const request of old) {
      const label = monthLabel(requestTrip(request).exitAt, now.getTime());
      const last = groups[groups.length - 1];
      if (last?.label === label) last.leaves.push(request);
      else groups.push({ label, leaves: [request] });
    }
    const taken = active.filter(({ state }) => state.kind !== "rejected").map(({ request }) => requestTrip(request));
    return { current: active, months: groups, next: nextWeekend(now, calendar, taken) };
  }, [requests, longLeaveDays, now, calendar]);

  const inReview = current.some(({ state }) => state.kind === "review");
  const refused = current.some(({ state }) => state.kind === "rejected");
  const missed = missedClasses(next, calendar).length;
  const saved = details ?? (requests[0] ? detailsOf(requests[0]) : NO_DETAILS);

  const open = (trip: LeaveTrip, from: LeaveDetails) => {
    if (inReview) return Toast.show(leaveErrorText("leave_already_in_flight"), { type: "info" });
    haptic("selection");
    setDraft({ trip, details: from });
  };
  // A leave still ahead keeps its own days. A past one moves to the next matching week.
  const again = (request: LeaveRequest) => open(repeatTrip(request, now) ?? next, detailsOf(request));

  if (lastSyncAt === null) {
    return (
      <View className="flex-1 items-center justify-center gap-4 p-8">
        {loading || !failed ? <ActivityIndicator size="large" color={theme.text} /> : (
          <>
            <Text className="text-center text-[15px]" style={{ color: theme.textSecondary }}>Could not reach the attendance portal</Text>
            <View className="w-40"><TicketButton label="Try again" onPress={() => void load({ force: true })} /></View>
          </>
        )}
      </View>
    );
  }

  return (
    <>
      <ScrollView
        {...refresh.touchHandlers} className="flex-1" contentContainerClassName="gap-4 px-4 pb-[100px] pt-1" showsVerticalScrollIndicator={false}
        refreshControl={
          <PullRefresh
            enabled={Platform.OS !== "web" && refresh.enabled} refreshing={loading} onRefresh={refresh.onRefresh}
          />
        }
      >
        {failed && (
          <Pressable accessibilityRole="button" onPress={() => void load({ force: true })} className="self-center active:opacity-60" hitSlop={8}>
            <Text className="text-[13px]" style={{ color: bad }}>Could not refresh. Tap to try again.</Text>
          </Pressable>
        )}
        {current.map(({ request, state }) => (
          <RequestTicket
            key={request.id} request={request} state={state} longLeaveDays={longLeaveDays}
            onWithdraw={() => setWithdrawing(request.id)}
            onChange={() => again(request)}
          />
        ))}
        {!inReview && !refused && current.length > 0 && (
          <Pressable
            accessibilityRole="button" onPress={() => open(next, saved)} hitSlop={6}
            className="h-11 flex-row items-center gap-2 self-center rounded-full border pl-4 pr-5 active:opacity-60" style={{ borderColor: line }}
          >
            <Ionicons name="add" size={18} color={theme.amberInk} />
            <Text className="text-[14px] font-semibold" style={{ color: theme.text }}>Add a leave</Text>
          </Pressable>
        )}
        {current.length === 0 && (
          <Ticket
            line={line} behind={theme.background}
            parts={[
              <TripHeader
                key="trip" trip={next} noteColor={missed ? bad : undefined}
                note={tripNote(next, missed)}
              />,
              <View key="apply" className="p-3.5"><TicketButton label="Apply" onPress={() => open(next, saved)} /></View>,
            ]}
          />
        )}
        {months.map(({ label, leaves }) => (
          <View key={label} className="gap-2.5">
            <Text className="px-0.5 text-[13px]" style={{ color: theme.textSecondary }}>{label}</Text>
            {leaves.map((request) => (
              <OldTicket
                key={request.id} request={request} state={leaveState(request, longLeaveDays, now.getTime())} onRepeat={() => again(request)}
              />
            ))}
          </View>
        ))}
      </ScrollView>
      {draft && <LeaveSheet initial={draft.trip} details={draft.details} calendar={calendar} onClose={() => setDraft(null)} />}
      {withdrawing && <WithdrawSheet id={withdrawing} onClose={() => setWithdrawing(null)} />}
    </>
  );
}
