import { Button } from "@/components/ui/button";
import { Colors } from "@/constants/theme";
import { courses } from "@/data/timetable/courses";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useTimetableStore } from "@/stores/timetable-store";
import type { TimetablePreferences } from "@/types";
import { branches, resolveTimetable } from "@/utils/published-timetable";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionPicker } from "./section-picker";

function Choices<T extends string | number>({
  values, selected, onSelect, label = String, columns = false,
}: {
  values: readonly T[];
  selected?: T;
  onSelect: (value: T) => void;
  label?: (value: T) => string;
  columns?: boolean;
}) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <View className="flex-row flex-wrap gap-1 rounded-2xl p-1" style={{ backgroundColor: theme.backgroundSecondary }}>
      {values.map((value) => (
        <Pressable
          key={value}
          accessibilityRole="radio"
          accessibilityState={{ checked: selected === value }}
          className="min-h-11 flex-1 items-center justify-center rounded-xl px-1 py-2"
          style={{
            flexBasis: columns ? "46%" : 0,
            backgroundColor: selected === value ? theme.text : "transparent",
          }}
          onPress={() => onSelect(value)}
        >
          <Text className="text-center text-sm font-semibold" style={{ color: selected === value ? theme.background : theme.text }}>
            {label(value)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function TimetableSetup({
  batchPrompt, onClose,
}: {
  batchPrompt: boolean;
  onClose: () => void;
}) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const { bottom } = useSafeAreaInsets();
  const { account, even2027, savePreferences } = useTimetableStore();
  const [draft, setDraft] = useState<TimetablePreferences>(even2027);
  const profile = resolveTimetable(account, draft);
  const { semester, branch, batch, batches, choices, source, automaticBatch } = profile;
  const [editProfile, setEditProfile] = useState(!semester || !branch);
  const [expanded, setExpanded] = useState<string | null>(null);

  const heading = { color: theme.text };
  const secondary = { color: theme.textSecondary };

  function changeProfile(change: TimetablePreferences) {
    setDraft({ ...draft, ...change, batch: undefined, sections: {} });
    setExpanded(null);
  }

  function chooseSection(id: string, section?: string) {
    const sections = { ...draft.sections };
    if (section) sections[id] = section;
    else delete sections[id];
    setDraft({ ...draft, sections });
    setExpanded(null);
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-end bg-black/60">
        <Pressable className="absolute inset-0" onPress={onClose} />
        <View
          className="max-h-[92%] w-full max-w-[520px] rounded-t-[28px] px-5 pt-3"
          style={{ backgroundColor: theme.background, paddingBottom: Math.max(bottom, 16) }}
        >
          <View className="mb-3 h-1 w-10 self-center rounded-full" style={{ backgroundColor: theme.border }} />
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-2xl font-bold" style={heading}>{batchPrompt ? "Choose your batch" : "Timetable settings"}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} onPress={onClose} className="p-2">
              <Ionicons name="close" size={22} color={theme.text} />
            </Pressable>
          </View>
          <KeyboardAwareScrollView
            keyboardShouldPersistTaps="handled"
            bottomOffset={32}
            showsVerticalScrollIndicator={false}
            contentContainerClassName="gap-4 pb-4"
          >
            <Choices
              values={["published", "attendance"] as const}
              selected={source}
              label={(value) => value === "published" ? "Even 2027" : "Attendance"}
              onSelect={(value) => setDraft({ ...draft, source: value })}
            />
            {source === "published" && (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: editProfile }}
                  className="min-h-11 flex-row items-center gap-2"
                  onPress={() => setEditProfile(!editProfile)}
                >
                  <Text className="flex-1 text-base font-semibold" style={heading}>
                    {branch ? branches[branch] : "Choose branch"}
                  </Text>
                  <Text className="text-sm" style={secondary}>{semester ? `Semester ${semester}` : "Choose semester"}</Text>
                  <Ionicons name={editProfile ? "chevron-up" : "chevron-down"} size={16} color={theme.textSecondary} />
                </Pressable>
                {editProfile && (
                  <View className="gap-2">
                    <Choices
                      values={["BCS", "BCD", "BEC", "BCY"] as const}
                      columns
                      label={(value) => branches[value]}
                      selected={branch}
                      onSelect={(value) => { if (value !== branch) changeProfile({ branch: value }); }}
                    />
                    <Choices
                      values={[4, 6, 8] as const}
                      label={(value) => `Sem ${value}`}
                      selected={semester}
                      onSelect={(value) => { if (value !== semester) changeProfile({ semester: value }); }}
                    />
                  </View>
                )}
                {batches.length === 1 && (
                  <Text className="text-sm" style={secondary}>Batch {batch}</Text>
                )}
                {batches.length > 1 && (
                  <View className="gap-2">
                    <View className="flex-row items-center justify-between">
                      <Text className="font-semibold" style={heading}>Batch</Text>
                      {automaticBatch === batch && batch && <Text className="text-xs" style={secondary}>From roll number</Text>}
                    </View>
                    <Choices
                      values={batches}
                      selected={batch}
                      onSelect={(value) => {
                        setDraft({ ...draft, batch: value === automaticBatch ? undefined : value });
                        setExpanded(null);
                      }}
                    />
                  </View>
                )}
                {!batchPrompt && choices.map((group) => {
                  const selected = group.selected;
                  const isOpen = expanded === group.id;
                  const code = selected?.classes[0][4];
                  return (
                    <View key={group.id} className="gap-2">
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ expanded: isOpen }}
                        className="min-h-12 flex-row items-center gap-2 rounded-2xl px-3 py-2"
                        style={{ backgroundColor: theme.backgroundSecondary }}
                        onPress={() => setExpanded(isOpen ? null : group.id)}
                      >
                        <View className="flex-1">
                          <Text className="font-semibold" style={heading}>{group.title}</Text>
                          {code && group.id !== "shared" && (
                            <Text className="mt-1 text-sm" style={secondary}>{courses[code]}</Text>
                          )}
                        </View>
                        <Text className="text-sm" style={secondary}>{selected?.section ?? "Choose"}</Text>
                        <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={16} color={theme.textSecondary} />
                      </Pressable>
                      {isOpen && (
                        <SectionPicker
                          group={group}
                          selected={selected}
                          onSelect={(section) => chooseSection(group.id, section)}
                        />
                      )}
                    </View>
                  );
                })}
              </>
            )}
            {!batchPrompt && Object.keys(draft).length > 0 && (
              <Button title="Reset to defaults" variant="ghost" onPress={() => {
                setDraft({});
                setExpanded(null);
                setEditProfile(!resolveTimetable(account).branch);
              }} />
            )}
          </KeyboardAwareScrollView>
          <Button
            title={batchPrompt && source === "published" ? "Use this batch" : "Save timetable"}
            disabled={source === "published" && !profile.schedule}
            onPress={() => {
              savePreferences(draft);
              onClose();
            }}
          />
        </View>
      </View>
    </Modal>
  );
}
