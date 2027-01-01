import { StatusLine, StatusMark } from "@/components/dashboard/status-line";
import { useLeaveCalendar } from "@/hooks/use-leave-calendar";
import { useLeaveStore } from "@/stores/leave-store";
import type { LeaveTrip } from "@/types";
import { dayLabel, lastDetails, timeLabel, weekendTomorrow } from "@/utils/leave";
import { lazy, Suspense, useState } from "react";
import { View } from "react-native";
import { openLeaveTab } from "./open-leave-tab";
import { useTicketColors } from "./ticket";

const LeaveSheet = lazy(() => import("./leave-sheet").then(({ LeaveSheet: Sheet }) => ({ default: Sheet })));

/** The day before a free weekend starts, a way to apply for it from the dashboard. */
export function WeekendLine({ now }: { now: Date }) {
  const { theme } = useTicketColors();
  const calendar = useLeaveCalendar();
  const { requests, details, lastSyncAt } = useLeaveStore();
  const [draft, setDraft] = useState<LeaveTrip | null>(null);
  // An open sheet keeps its trip when midnight passes.
  const trip = weekendTomorrow(now, calendar) ?? draft;
  // Without an answer from the portal there is no login to apply with.
  if (!trip || lastSyncAt === null) return null;

  return (
    <View className="mt-2.5">
      <StatusLine
        mark={<StatusMark icon="airplane-outline" color={theme.amberInk} />}
        title="Leave this weekend?" detail={`${dayLabel(trip.exitAt)}, ${timeLabel(trip.exitAt)} to ${dayLabel(trip.returnAt)}`}
        opens="Leave" onPress={openLeaveTab}
        action={{ label: "Apply", hint: "Apply for leave this weekend", onPress: () => setDraft(trip) }}
      />
      {draft && (
        <Suspense fallback={null}>
          <LeaveSheet initial={draft} details={lastDetails(details, requests)} calendar={calendar} onClose={() => setDraft(null)} />
        </Suspense>
      )}
    </View>
  );
}
