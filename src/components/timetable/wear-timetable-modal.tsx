import { Button } from "@/components/ui/button";
import { PopupSheet } from "@/components/ui/popup-sheet";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { WearTimetableSource } from "../../../shared/wear-timetable";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

interface WearTimetableModalProps {
  source: WearTimetableSource;
  accountSlotCount: number;
  lastSyncedAt: number | null;
  onClose: () => void;
  onSave: (source: WearTimetableSource) => Promise<string | null>;
}

export function WearTimetableModal({
  source, accountSlotCount, lastSyncedAt, onClose, onSave,
}: WearTimetableModalProps) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [selected, setSelected] = useState(source);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setIsSaving(true);
    setError(null);
    try {
      const message = await onSave(selected);
      if (message) setError(message);
      else onClose();
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <PopupSheet title="Watch timetable" icon="watch-outline" onClose={onClose}>
      <ScrollView contentContainerClassName="gap-2 pb-4">
        {(["account", "template"] as const).map((value) => {
          const checked = selected === value;
          const unavailable = value === "account" && accountSlotCount === 0;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ checked, disabled: isSaving || unavailable }}
              disabled={isSaving || unavailable}
              onPress={() => { setSelected(value); setError(null); }}
              className="min-h-14 flex-row items-center gap-3 rounded-xl px-4 py-3 active:opacity-70"
              style={{ backgroundColor: checked ? theme.amberSoft : theme.group }}
            >
              <View className="flex-1 gap-1">
                <Text className="font-semibold" style={{ color: checked ? theme.amberInk : theme.text }}>
                  {value === "account" ? "My timetable" : "Built-in template"}
                </Text>
                {unavailable && <Text className="text-sm" style={{ color: theme.textSecondary }}>No confirmed classes</Text>}
              </View>
              <Ionicons name={checked ? "checkmark-circle" : "ellipse-outline"} size={21} color={checked ? theme.amberInk : theme.textSecondary} />
            </Pressable>
          );
        })}
        {lastSyncedAt !== null && (
          <Text className="mt-1 text-sm" style={{ color: theme.textSecondary }}>
            Last sent {new Date(lastSyncedAt).toLocaleString()}
          </Text>
        )}
        {error && <Text style={{ color: theme.dangerInk }}>{error}</Text>}
      </ScrollView>
      <Button
        loading={isSaving}
        disabled={selected === "account" && accountSlotCount === 0}
        title={selected === "template" ? "Restore watch template" : "Send to watch"}
        onPress={send}
      />
    </PopupSheet>
  );
}
