import type { LeaveRequest } from "@/types";
import { dayLabel, requestTrip, type LeaveState } from "@/utils/leave";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { REVIEWERS } from "./reviewers";
import { Dashes, Notch, useTicketColors } from "./ticket";

const STUB = 84;

/** A past leave. Its stub tears off to ask for the same days again. */
export function OldTicket({ request, state, onRepeat }: { request: LeaveRequest; state: LeaveState; onRepeat: () => void }) {
  const { theme, dark, line, good, bad } = useTicketColors();
  const { exitAt, returnAt } = requestTrip(request);
  const edge = dark ? "#2E2E2E" : line;
  const mark = state.kind === "rejected"
    ? { icon: "close-circle", color: bad, text: `Turned down by the ${REVIEWERS[state.by]}` } as const
    : state.kind === "withdrawn"
      ? { icon: "remove-circle", color: theme.textSecondary, text: "Withdrawn" } as const
      : { icon: "checkmark-circle", color: good, text: request.reason } as const;
  const days = [dayLabel(exitAt), dayLabel(returnAt)];

  return (
    <View className="flex-row rounded-[20px] border" style={{ borderColor: edge, backgroundColor: theme.background }}>
      <View className="min-w-0 flex-1 gap-1.5 px-4 py-3.5">
        <View className="flex-row items-center gap-2">
          {days.filter((day, index) => days.indexOf(day) === index).map((day, index) => (
            <View key={day} className="flex-row items-center gap-2">
              {index > 0 && <Ionicons name="arrow-forward" size={14} color={theme.textSecondary} />}
              <Text className="text-[18px] font-bold tracking-tight" style={{ color: theme.text }}>{day}</Text>
            </View>
          ))}
        </View>
        <View className="flex-row items-center gap-1.5">
          <Ionicons name={mark.icon} size={15} color={mark.color} />
          <Text numberOfLines={1} className="shrink text-[13px]" style={{ color: theme.textSecondary }}>{mark.text}</Text>
        </View>
      </View>
      <View className="my-3 w-0.5"><Dashes vertical color={line} /></View>
      <Pressable
        accessibilityRole="button" accessibilityLabel={`Repeat ${days.join(" to ")}`} onPress={onRepeat}
        className="items-center justify-center gap-1 active:opacity-60" style={{ width: STUB }}
      >
        <Ionicons name="repeat" size={19} color={theme.amberInk} />
        <Text className="text-[13px] font-bold" style={{ color: theme.text }}>Repeat</Text>
      </Pressable>
      <Notch edge="top" line={edge} behind={theme.background} offset={STUB - 7} />
      <Notch edge="bottom" line={edge} behind={theme.background} offset={STUB - 7} />
    </View>
  );
}
