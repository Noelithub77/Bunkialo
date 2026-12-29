import type { LeaveRequest } from "@/types";
import { nightsLabel, requestTrip, type LeaveState } from "@/utils/leave";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { openGate, openLeaves } from "./gate";
import { Stamps } from "./stamps";
import { Ticket, TripHeader, useTicketColors } from "./ticket";
import { TicketButton } from "./ticket-button";
import { useReviewerMail } from "./use-reviewer-mail";

interface RequestTicketProps {
  request: LeaveRequest;
  state: LeaveState;
  longLeaveDays: number;
  onWithdraw: () => void;
  onChange: () => void;
}

/** A leave on its way: the same ticket, stamped by each person who agrees. */
export function RequestTicket({ request, state, longLeaveDays, onWithdraw, onChange }: RequestTicketProps) {
  const { theme, line, good, goodLine, bad, badLine } = useTicketColors();
  const trip = requestTrip(request);
  const approved = state.kind === "approved" || state.kind === "out";
  const mail = useReviewerMail(request, state);
  const refusal = state.kind === "rejected" ? request.reviews[state.by].comment : null;

  return (
    <Ticket
      line={approved ? goodLine : state.kind === "rejected" ? badLine : line}
      behind={theme.background}
      parts={[
        <TripHeader
          key="trip" trip={trip}
          note={approved ? "Approved" : state.kind === "rejected" ? "Turned down" : nightsLabel(trip)}
          noteColor={approved ? good : state.kind === "rejected" ? bad : undefined}
        />,
        <View key="stamps" className="gap-4 p-4">
          <Stamps request={request} state={state} longLeaveDays={longLeaveDays} />
          {refusal && <Text className="text-center text-[15px] leading-5" style={{ color: theme.text }}>{refusal}</Text>}
          <View className="flex-row justify-center gap-2.5">
            {mail && (
              <Pressable
                accessibilityRole="button" onPress={mail.open}
                className="h-12 flex-1 flex-row items-center justify-center gap-2 rounded-full border active:opacity-60" style={{ borderColor: line }}
              >
                <Ionicons name="mail-outline" size={18} color={theme.amberInk} />
                <Text className="text-[15px] font-semibold" style={{ color: theme.text }}>{mail.label}</Text>
              </Pressable>
            )}
            {approved && <View className="flex-1"><TicketButton label="Scan at the gate" icon="qr-code-outline" onPress={openGate} /></View>}
            {state.kind === "rejected" && <View className="flex-1"><TicketButton label="Change and send again" onPress={onChange} /></View>}
            <Pressable
              accessibilityRole="link" accessibilityLabel="Open on the attendance portal" onPress={openLeaves}
              className="h-12 w-12 items-center justify-center rounded-full border active:opacity-60" style={{ borderColor: line }}
            >
              <Ionicons name="arrow-up" size={19} color={theme.text} style={{ transform: [{ rotate: "45deg" }] }} />
            </Pressable>
          </View>
          {mail?.picker}
          {(state.kind === "review" || state.kind === "approved") && (
            <Pressable accessibilityRole="button" onPress={onWithdraw} hitSlop={12} className="self-center active:opacity-60">
              <Text className="text-[14px] font-semibold" style={{ color: theme.textSecondary }}>Withdraw</Text>
            </Pressable>
          )}
        </View>,
      ]}
    />
  );
}
