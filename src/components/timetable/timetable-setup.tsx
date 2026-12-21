import { Button } from "@/components/ui/button";
import { Colors } from "@/constants/theme";
import { branchCodes, branches, courses, semesters, term } from "@/data/timetable";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { haptic } from "@/utils/haptics";
import { useTimetableStore } from "@/stores/timetable-store";
import type { TimetablePreferences } from "@/types";
import { resolveTimetable } from "@/utils/published-timetable";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { PopupSheet, SheetIconButton } from "@/components/ui/popup-sheet";
import { availableChanges, decideChange } from "@/utils/timetable-changes";
import { ChangePreview } from "./timetable-change";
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
    <View className="flex-row flex-wrap gap-1 rounded-2xl border p-1" style={{ backgroundColor: theme.group, borderColor: theme.sheetBorder }}>
      {values.map((value) => (
        <Pressable
          key={value}
          accessibilityRole="radio"
          accessibilityState={{ checked: selected === value }}
          className="min-h-11 flex-1 items-center justify-center rounded-xl px-1 py-2"
          style={{
            flexBasis: columns ? "46%" : 0,
            backgroundColor: selected === value ? theme.amberSoft : "transparent",
          }}
          onPress={() => {
            if (selected !== value) haptic("selection");
            onSelect(value);
          }}
        >
          <Text className="text-center text-sm font-semibold" style={{ color: selected === value ? theme.amberInk : theme.text }}>
            {label(value)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function TimetableSetup({
  visible, batchPrompt, onClose, onSave,
}: {
  visible: boolean;
  batchPrompt: boolean;
  onClose: () => void;
  onSave: () => void;
}) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const { account, even2027, savePreferences, changeReviews } = useTimetableStore();
  const [draft, setDraft] = useState<TimetablePreferences>(even2027);
  const profile = resolveTimetable(account, draft);
  const { semester, branch, batch, batches, choices, source, automaticBatch } = profile;
  const [editProfile, setEditProfile] = useState(!semester || !branch);
  const [expanded, setExpanded] = useState<string | null>(null);

  const current = resolveTimetable(account, even2027);
  const sameSchedule = semester === current.semester && branch === current.branch && batch === current.batch &&
    choices.every((group, index) => group.selected === current.choices[index]?.selected);
  const reviews = sameSchedule ? availableChanges(changeReviews, draft.changes) : [];
  const isDefault = Object.keys(draft).length === 0;
  // Saving a reset can reopen the batch prompt for an ambiguous roll number.
  const canSave = source === "attendance" || !!profile.schedule || (!batchPrompt && isDefault);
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
    <PopupSheet
      visible={visible}
      title={batchPrompt ? "Choose your batch" : "Timetable"}
      icon={batchPrompt ? "people-outline" : "calendar-outline"}
      onClose={onClose}
      action={!batchPrompt && !isDefault && (
        <SheetIconButton
          icon="refresh-outline"
          label="Reset to roll number defaults"
          onPress={() => {
            setDraft({});
            setExpanded(null);
            setEditProfile(!resolveTimetable(account).branch);
          }}
        />
      )}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-4 pb-4"
      >
        <Choices
          values={["published", "attendance"] as const}
          selected={source}
          label={(value) => value === "published" ? term.label : "Attendance"}
          onSelect={(value) => setDraft({ ...draft, source: value })}
        />
        {source === "published" && (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: editProfile }}
              className="min-h-12 flex-row items-center gap-2 rounded-xl border px-3 py-2"
              style={{ backgroundColor: theme.group, borderColor: theme.sheetBorder }}
              onPress={() => setEditProfile(!editProfile)}
            >
              <Text className="flex-1 text-base font-semibold" style={heading}>
                {branch ? branches[branch].name : "Choose branch"}
              </Text>
              <Text className="shrink text-sm" style={secondary}>{semester ? `Semester ${semester}` : "Choose semester"}</Text>
              <Ionicons name={editProfile ? "chevron-up" : "chevron-down"} size={16} color={theme.textSecondary} />
            </Pressable>
            {editProfile && (
              <View className="gap-2">
                <Choices
                  values={branchCodes}
                  columns
                  label={(value) => branches[value].name}
                  selected={branch}
                  onSelect={(value) => { if (value !== branch) changeProfile({ branch: value }); }}
                />
                <Choices
                  values={semesters}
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
            {!batchPrompt && reviews.length > 0 && (
              <View className="gap-3">
                <Text className="font-semibold" style={heading}>Weekly changes</Text>
                {reviews.map((change) => (
                  <View key={change.id} className="gap-3 rounded-2xl border p-3" style={{ borderColor: theme.sheetBorder }}>
                    <ChangePreview change={change} />
                    <Choices
                      values={["keep", "apply"] as const}
                      selected={draft.changes?.[change.id]?.decision === "apply" ? "apply" : "keep"}
                      label={(value) => value === "keep" ? "Original" : change.moves.length === 2 ? "Swapped" : "New time"}
                      onSelect={(value) => setDraft(decideChange(draft, change, value))}
                    />
                  </View>
                ))}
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
                    className="min-h-12 flex-row items-center gap-2 rounded-2xl border px-3 py-2"
                    style={{ backgroundColor: theme.group, borderColor: theme.sheetBorder }}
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
      </ScrollView>
      <Button
        title={batchPrompt && source === "published" ? "Use this batch" : "Save"}
        disabled={!canSave}
        onPress={() => {
          savePreferences(draft);
          haptic("success");
          onSave();
        }}
      />
    </PopupSheet>
  );
}
