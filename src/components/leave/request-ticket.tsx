import type { LeaveRequest } from "@/types";
import { nightsLabel, requestTrip, type LeaveState } from "@/utils/leave";
import { Linking, Pressable, Text, View } from "react-native";
import { Stamps } from "./stamps";
import { Ticket, TripHeader, useTicketColors } from "./ticket";
import { TicketButton } from "./ticket-button";

const GATE_PAGE = "https://attendance.iiitkottayam.ac.in/gate/exit";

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
          {approved && <TicketButton label="Scan at the gate" icon="qr-code-outline" onPress={() => void Linking.openURL(GATE_PAGE)} />}
          {state.kind === "rejected" && <TicketButton label="Change and send again" onPress={onChange} />}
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
