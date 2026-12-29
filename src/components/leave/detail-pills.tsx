import { Input } from "@/components/ui/input";
import { Colors } from "@/constants/theme";
import type { LeaveDetails } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState, type ComponentProps } from "react";
import { Pressable, View, type TextInputProps } from "react-native";
import { Text } from "@/components/ui/text";
import { useTicketColors } from "./ticket";

type Field = keyof LeaveDetails;

export const DETAIL_FIELDS: { field: Field; label: string; icon: ComponentProps<typeof Ionicons>["name"]; input: TextInputProps }[] = [
  { field: "destination", label: "Place", icon: "location-outline", input: { placeholder: "Home", maxLength: 300, autoCapitalize: "words" } },
  { field: "reason", label: "Reason", icon: "chatbubble-outline", input: { placeholder: "Going home", maxLength: 500 } },
  { field: "phone", label: "Phone", icon: "call-outline", input: { placeholder: "10 digit number", maxLength: 16, inputMode: "tel", autoComplete: "tel" } },
];

/** Place, reason and phone. A tap edits one; a dashed pill is still empty. */
export function DetailPills({ details, problem, onChange }: {
  details: LeaveDetails; problem: { field: string; text: string } | null; onChange: (details: Partial<LeaveDetails>) => void;
}) {
  const { theme, dark, line } = useTicketColors();
  const [editing, setEditing] = useState<Field | null>(null);
  const open = DETAIL_FIELDS.find(({ field }) => field === editing);

  return (
    <View className="gap-3 px-3 pb-3.5 pt-3.5">
      <View className="flex-row flex-wrap gap-1.5">
        {DETAIL_FIELDS.map(({ field, label, icon }) => {
          const value = details[field].trim();
          const accent = !value || field === editing;
          return (
            <Pressable
              key={field} accessibilityRole="button" accessibilityLabel={value ? `${label}, ${value}` : `Add ${label}`}
              onPress={() => setEditing(editing === field ? null : field)} hitSlop={4}
              className={`max-w-full flex-row items-center gap-1 rounded-full border px-2.5 py-2 active:opacity-60 ${value ? "" : "border-dashed"}`}
              style={{ borderColor: accent ? (dark ? Colors.accent : theme.amberInk) : line }}
            >
              <Ionicons name={value ? icon : "add"} size={14} color={field === "destination" || !value ? theme.amberInk : theme.textSecondary} />
              <Text numberOfLines={1} className="shrink text-[12.5px] font-semibold" style={{ color: value ? theme.text : theme.amberInk }}>
                {value || label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {open && (
        <Input
          key={open.field} {...open.input} accessibilityLabel={open.label} autoFocus returnKeyType="done"
          value={details[open.field]} onChangeText={(text) => onChange({ [open.field]: text })}
          onSubmitEditing={() => setEditing(null)}
          error={problem?.field === open.field && details[open.field].trim() ? problem.text : undefined}
        />
      )}
    </View>
  );
}
