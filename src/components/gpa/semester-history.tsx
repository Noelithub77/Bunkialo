import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopupSheet, SheetIconButton } from "@/components/ui/popup-sheet";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useGpaStore } from "@/stores/gpa-store";
import type { SemesterGpaEntry } from "@/types";
import { useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

const parseNumberInput = (value: string, max?: number): number | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("-")) return 0;
  const normalized = trimmed.replace(",", ".");
  const cleaned = normalized.replace(/[^0-9.]/g, "");
  const firstDotIndex = cleaned.indexOf(".");
  const sanitized =
    firstDotIndex === -1
      ? cleaned
      : `${cleaned.slice(0, firstDotIndex + 1)}${cleaned
          .slice(firstDotIndex + 1)
          .replace(/\./g, "")}`;
  if (!sanitized) return null;
  const numeric = Number(sanitized);
  if (!Number.isFinite(numeric)) return null;
  if (numeric < 0) return 0;
  if (max !== undefined) return Math.min(max, numeric);
  return numeric;
};

function SemesterField({ semester, field }: {
  semester: SemesterGpaEntry;
  field: "sgpa" | "credits";
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const updateSemester = useGpaStore((state) => state.updateSemester);
  const score = field === "sgpa";
  const label = score ? "Semester GPA" : "Credits";
  return (
    <View className="flex-1">
      <Input
        label={label}
        accessibilityLabel={`${semester.label} ${label}`}
        keyboardType="decimal-pad"
        inputMode="decimal"
        value={draft ?? semester[field]?.toString() ?? ""}
        placeholder={score ? "0.00" : "23"}
        onChangeText={(value) => {
          setDraft(value);
          const parsed = parseNumberInput(value, score ? 10 : undefined);
          updateSemester(semester.id, score ? { sgpa: parsed } : { credits: parsed ?? 23 });
        }}
        onBlur={() => setDraft(null)}
      />
    </View>
  );
}

export function SemesterHistory({ onClose, currentCredits, previousAverage }: {
  onClose: () => void;
  currentCredits: number;
  previousAverage: number | null;
}) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const { previousSemesters, addSemester, removeSemester } = useGpaStore();
  return (
    <PopupSheet title="Previous semesters" icon="school-outline" onClose={onClose}>
      {previousAverage !== null && (
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="text-sm" style={{ color: theme.textSecondary }}>Previous cumulative GPA</Text>
          <Text className="text-lg font-semibold" style={{ color: theme.text }}>{previousAverage.toFixed(2)}</Text>
        </View>
      )}
      <KeyboardAwareScrollView
        bottomOffset={32}
        contentContainerClassName="gap-3 pb-4"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {previousSemesters.map((semester, index) => (
          <View key={semester.id} className="gap-2 rounded-2xl border p-3" style={{ borderColor: theme.border }}>
            <View className="min-h-9 flex-row items-center justify-between gap-2">
              <Text className="text-base font-semibold" style={{ color: theme.text }}>
                {semester.label || `Sem ${index + 1}`}
              </Text>
              {index > 0 && index === previousSemesters.length - 1 && (
                <SheetIconButton
                  icon="trash-outline"
                  label={`Remove ${semester.label}`}
                  onPress={() => removeSemester(semester.id)}
                />
              )}
            </View>
            <View className="flex-row gap-2">
              <SemesterField semester={semester} field="sgpa" />
              <SemesterField semester={semester} field="credits" />
            </View>
          </View>
        ))}
      </KeyboardAwareScrollView>
      <View className="flex-row gap-2 pt-2">
        <Button
          className="flex-1"
          variant="secondary"
          title="Add semester"
          onPress={() => addSemester({ credits: currentCredits || 23 })}
        />
        <Button className="flex-1" title="Done" onPress={onClose} />
      </View>
    </PopupSheet>
  );
}
