import type { Colors } from "@/constants/theme";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, TextInput, View } from "react-native";
import { appFont, Text } from "@/components/ui/text";
import { SettingsGroup } from "./setting-row";

type CustomRemindersSectionProps = {
  newReminder: string;
  onAddReminder: () => void;
  onChangeNewReminder: (value: string) => void;
  onRemoveReminder: (minutes: number) => void;
  reminders: number[];
  theme: typeof Colors.light;
};

export function CustomRemindersSection({
  newReminder, onAddReminder, onChangeNewReminder, onRemoveReminder, reminders, theme,
}: CustomRemindersSectionProps) {
  const minutes = Number(newReminder);
  const canAdd = Number.isSafeInteger(minutes) && minutes > 0 && !reminders.includes(minutes);
  return (
    <SettingsGroup theme={theme} title="Remind me before">
      <View className="gap-3 px-4 py-3">
        {reminders.length > 0 && (
          <View className="flex-row flex-wrap gap-2">
            {reminders.map((value) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${value} minute reminder`}
                onPress={() => onRemoveReminder(value)}
                className="min-h-11 flex-row items-center gap-2 rounded-full border px-3 active:opacity-60"
                style={{ borderColor: theme.sheetBorder }}
              >
                <Text className="text-sm font-medium" style={{ color: theme.text }}>{value} min</Text>
                <Ionicons name="close" size={16} color={theme.textSecondary} />
              </Pressable>
            ))}
          </View>
        )}
        <View className="flex-row items-center gap-2">
          <TextInput
            accessibilityLabel="Minutes before deadline"
            className="min-h-12 flex-1 rounded-full border px-4 text-base"
            style={{ ...appFont, color: theme.text, borderColor: theme.sheetBorder }}
            placeholder="Minutes"
            placeholderTextColor={theme.textSecondary}
            value={newReminder}
            onChangeText={onChangeNewReminder}
            keyboardType="number-pad"
            returnKeyType="done"
            onSubmitEditing={() => { if (canAdd) onAddReminder(); }}
          />
          <Pressable
            className="h-12 w-12 items-center justify-center rounded-full border active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel="Add reminder"
            disabled={!canAdd}
            style={{ backgroundColor: canAdd ? theme.amberInk : theme.sheet, borderColor: canAdd ? theme.amberInk : theme.sheetBorder }}
            onPress={onAddReminder}
          >
            <Ionicons name="add" size={22} color={canAdd ? theme.background : theme.textSecondary} />
          </Pressable>
        </View>
      </View>
    </SettingsGroup>
  );
}
