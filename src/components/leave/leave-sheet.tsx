import { PopupSheet } from "@/components/ui/popup-sheet";
import type { LeaveDetails, LeaveTrip } from "@/types";
import { useBunkStore } from "@/stores/bunk-store";
import { useLeaveStore } from "@/stores/leave-store";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { localDate } from "@/utils/clock";
import { timetableColor } from "@/utils/course-color";
import { haptic } from "@/utils/haptics";
import { draftProblem, leaveDates, missedClasses, shiftDate, tripNote, type LeaveCalendar } from "@/utils/leave";
import { hoursFor } from "@/utils/leave-slider";
import { useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { ConfirmLeave } from "./confirm-leave";
import { DaySlider } from "./day-slider";
import { DetailPills } from "./detail-pills";
import { Ticket, TripHeader, useTicketColors } from "./ticket";
import { TicketButton } from "./ticket-button";

const HALF_HOUR = 30 * 60_000;
/** Two weeks to slide through, and a few days past a longer leave. */
const DAYS_AHEAD = 14;
const DAYS_AFTER = 4;

/** The whole request on one ticket: slide the ends of the trip, check the pills and send. */
export function LeaveSheet({ initial, details: known, calendar, onClose }: {
  initial: LeaveTrip; details: LeaveDetails; calendar: LeaveCalendar; onClose: () => void;
}) {
  const { theme, line, bad } = useTicketColors();
  const send = useLeaveStore((state) => state.send);
  const courses = useBunkStore((state) => state.courses);
  const [trip, setTrip] = useState(initial);
  const [details, setDetails] = useState(known);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [{ dates, hours, earliest }] = useState(() => {
    const today = localDate(new Date());
    const lastDay = shiftDate(localDate(new Date(initial.returnAt)), DAYS_AFTER);
    const days = [today];
    while (days.length < DAYS_AHEAD || days[days.length - 1] < lastDay) days.push(shiftDate(days[days.length - 1], 1));
    return { dates: days, hours: hoursFor(initial), earliest: Math.ceil(Date.now() / HALF_HOUR) * HALF_HOUR };
  });

  const missed = missedClasses(trip, calendar).length;
  const problem = draftProblem({ ...trip, ...details }, Date.now());
  const course = (slot: { courseId: string; courseName: string }) => {
    const config = courses.find(({ courseId }) => courseId === slot.courseId)?.config;
    return { name: config?.alias || slot.courseName, color: timetableColor(slot.courseId, config?.color) };
  };

  const submit = async () => {
    setConfirming(false);
    // Checked again now, because the leaving time can pass while the sheet is open.
    const late = draftProblem({ ...trip, ...details }, Date.now());
    if (late) return setRefusal(late.text);
    setSending(true);
    const problemText = await send({ ...trip, ...details }, leaveDates(trip, calendar));
    setSending(false);
    if (problemText) {
      haptic("error");
      return setRefusal(problemText);
    }
    haptic("success");
    onClose();
    Toast.show("Leave sent to your advisor", { type: "success" });
  };
  const timeProblem = problem && (problem.field === "exit" || problem.field === "back") ? problem.text : null;

  return (
    <PopupSheet onClose={() => !sending && onClose()}>
      <GestureHandlerRootView style={{ flexShrink: 1 }}>
        <KeyboardAwareScrollView bottomOffset={90} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View pointerEvents={sending ? "none" : "auto"}>
            <Ticket
              line={line} behind={theme.sheet}
              parts={[
                <TripHeader key="trip" trip={trip} note={tripNote(trip, missed)} noteColor={missed ? bad : undefined} />,
                <DaySlider
                  key="days" initial={initial} trip={trip} dates={dates} hours={hours} earliest={earliest}
                  calendar={calendar} course={course} onChange={setTrip}
                />,
                <DetailPills
                  key="details" details={details} problem={problem}
                  onChange={(change) => setDetails((current) => ({ ...current, ...change }))}
                />,
              ]}
            />
          </View>
          {(refusal ?? timeProblem) && (
            <Text accessibilityLiveRegion="polite" className="mt-3 text-center text-[14px] leading-5" style={{ color: bad }}>
              {refusal ?? timeProblem}
            </Text>
          )}
          <View className="mt-3.5">
            <TicketButton
              label="Review" disabled={problem !== null} busy={sending}
              onPress={() => {
                setRefusal(null);
                setConfirming(true);
              }}
            />
          </View>
        </KeyboardAwareScrollView>
      </GestureHandlerRootView>
      {confirming && (
        <ConfirmLeave trip={trip} missed={missed} details={details} onCancel={() => setConfirming(false)} onConfirm={() => void submit()} />
      )}
    </PopupSheet>
  );
}
