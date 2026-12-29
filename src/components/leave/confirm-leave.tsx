import { PopupSheet } from "@/components/ui/popup-sheet";
import { SlideToConfirm } from "@/components/ui/slide-to-confirm";
import type { LeaveDetails, LeaveTrip } from "@/types";
import { tripNote } from "@/utils/leave";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ScrollView, View } from "react-native";
import { Text } from "@/components/ui/text";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { DETAIL_FIELDS } from "./detail-pills";
import { Ticket, TripHeader, useTicketColors } from "./ticket";

/** The last look before a real request goes to the college. Nothing is sent without the full slide. */
export function ConfirmLeave({ trip, missed, details, onCancel, onConfirm }: {
  trip: LeaveTrip; missed: number; details: LeaveDetails; onCancel: () => void; onConfirm: () => void;
}) {
  const { theme, line, bad } = useTicketColors();
  return (
    <PopupSheet title="Send this leave?" onClose={onCancel}>
      <ScrollView>
        <Ticket
          line={line} behind={theme.sheet}
          parts={[
            <TripHeader key="trip" trip={trip} note={tripNote(trip, missed)} noteColor={missed ? bad : undefined} />,
            <View key="details" className="gap-2.5 px-4 py-4">
              {DETAIL_FIELDS.map(({ field, label, icon }) => (
                <View key={field} className="flex-row items-start gap-2.5" accessible accessibilityLabel={`${label}, ${details[field].trim()}`}>
                  <Ionicons name={icon} size={17} color={theme.textSecondary} style={{ marginTop: 2 }} />
                  <Text className="flex-1 text-[15px] leading-5" style={{ color: theme.text }}>{details[field].trim()}</Text>
                </View>
              ))}
            </View>,
          ]}
        />
        <Text className="mt-3.5 text-center text-[13px] leading-5" style={{ color: theme.textSecondary }}>
          This goes to your advisor, who calls your parents
        </Text>
      </ScrollView>
      <GestureHandlerRootView style={{ marginTop: 16 }}>
        <SlideToConfirm label="Slide to send" onConfirm={onConfirm} />
      </GestureHandlerRootView>
    </PopupSheet>
  );
}
