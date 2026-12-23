import type { LeaveRequest } from "@/types";
import { dateLabel, requestRoute, type LeaveState } from "@/utils/leave";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text, View } from "react-native";
import { REVIEWERS } from "./reviewers";
import { useTicketColors } from "./ticket";

const TILTS = [-7, 9, -4, 6, -8];

function Stamp({ name, date, color, tilt, icon }: {
  name: string; date: string | null; color: string | null; tilt: number; icon: "checkmark" | "close";
}) {
  const { theme, line } = useTicketColors();
  return (
    <View className="flex-1 items-center" accessible accessibilityLabel={`${name}, ${date ?? "waiting"}`}>
      {color ? (
        <View
          className="mb-1.5 h-14 w-14 rounded-full border-2 p-[3px]"
          style={{ borderColor: color, transform: [{ rotate: `${tilt}deg` }] }}
        >
          <View className="flex-1 items-center justify-center rounded-full border" style={{ borderColor: `${color}88`, backgroundColor: `${color}14` }}>
            <Ionicons name={icon} size={24} color={color} />
          </View>
        </View>
      ) : (
        <View className="mb-1.5 h-14 w-14 rounded-full border border-dashed" style={{ borderColor: line }} />
      )}
      <Text className="text-[13px] font-semibold" style={{ color: color ? theme.text : theme.textSecondary }}>{name}</Text>
      <Text className="text-[11.5px]" style={{ color: theme.textSecondary }}>{date ?? "waiting"}</Text>
    </View>
  );
}

/** One stamp for each person who has to agree. A stamp lands when they do. */
export function Stamps({ request, state, longLeaveDays }: { request: LeaveRequest; state: LeaveState; longLeaveDays: number }) {
  const { good, bad } = useTicketColors();
  const reviewers = requestRoute(request, longLeaveDays);
  const reached = state.kind === "review" ? (state.waiting ? reviewers.indexOf(state.waiting) : 0)
    : state.kind === "rejected" ? reviewers.indexOf(state.by) : reviewers.length;
  const refused = state.kind === "rejected" ? state.by : null;
  return (
    <View className="flex-row items-start">
      <Stamp name="Sent" date={dateLabel(Date.parse(request.submittedAt))} color={good} tilt={TILTS[0]} icon="checkmark" />
      {reviewers.map((reviewer, index) => {
        const { at } = request.reviews[reviewer];
        const no = reviewer === refused;
        const done = no || index < reached;
        const name = REVIEWERS[reviewer];
        return (
          <Stamp
            key={reviewer} name={name[0].toUpperCase() + name.slice(1)}
            date={done ? (at ? dateLabel(Date.parse(at)) : "") : null}
            color={done ? (no ? bad : good) : null} tilt={TILTS[index + 1]} icon={no ? "close" : "checkmark"}
          />
        );
      })}
    </View>
  );
}
