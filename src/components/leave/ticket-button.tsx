import { Colors } from "@/constants/theme";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { ActivityIndicator, Pressable } from "react-native";
import { Text } from "@/components/ui/text";

const INK = Colors.dark.onAmber;

/** The one solid yellow button on a ticket or its sheet. */
export function TicketButton({ label, icon, onPress, disabled = false, busy = false }: {
  label: string; icon?: ComponentProps<typeof Ionicons>["name"]; onPress: () => void; disabled?: boolean; busy?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy} onPress={onPress}
      className="h-12 flex-row items-center justify-center gap-2 rounded-full active:opacity-80"
      style={{ backgroundColor: Colors.accent, opacity: disabled ? 0.4 : 1 }}
    >
      {busy ? <ActivityIndicator color={INK} /> : (
        <>
          {icon && <Ionicons name={icon} size={17} color={INK} />}
          <Text className="text-[15px] font-bold" style={{ color: INK }}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}
