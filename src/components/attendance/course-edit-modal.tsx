import { extractCourseName } from "@/utils/course-name";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/text";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Ionicons from "@expo/vector-icons/Ionicons";
import { haptic } from "@/utils/haptics";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopupSheet, SheetIconButton } from "@/components/ui/popup-sheet";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { CourseBunkData, CourseConfig, CustomCourseInput } from "@/types";
import { getRandomCourseColor } from "@/utils/course-color";

interface CourseEditModalProps {
  course: CourseBunkData | null;
  onClose: () => void;
  onSave: (id: string, config: CourseConfig) => void;
  onCreate: (input: CustomCourseInput) => void;
  onDelete: (course: CourseBunkData) => void;
}

export function CourseEditModal({ course, onClose, onSave, onCreate, onDelete }: CourseEditModalProps) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [courseName, setCourseName] = useState(course ? (course.isCustomCourse ? course.courseName : extractCourseName(course.courseName)) : "");
  const [alias, setAlias] = useState(course?.config?.alias ?? "");
  const [credits, setCredits] = useState(course?.config?.credits ?? 3);
  const [color, setColor] = useState(() => course?.config?.color ?? getRandomCourseColor());
  const [confirm, setConfirm] = useState(false);
  const removeLabel = course?.isCustomCourse ? "Delete course" : "Drop course";

  function save() {
    const details = { alias: alias.trim() || courseName.trim(), credits, color };
    if (course) {
      onSave(course.courseId, { ...details, courseCode: course.config?.courseCode ?? "" });
    } else {
      onCreate({ ...details, courseName: courseName.trim() });
    }
    haptic("success");
  }

  return (
    <PopupSheet
      title={course ? "Edit course" : "Add course"}
      icon="book-outline"
      onClose={onClose}
      action={course && <SheetIconButton icon="trash-outline" label={removeLabel} onPress={() => setConfirm(true)} />}
    >
      <KeyboardAwareScrollView keyboardShouldPersistTaps="handled" bottomOffset={32} contentContainerClassName="gap-4 pb-5">
        {course ? (
          <Text className="text-base font-medium" style={{ color: theme.text }}>{courseName}</Text>
        ) : (
          <Input label="Course name" placeholder="Data structures" value={courseName} onChangeText={setCourseName} />
        )}
        <Input label="Alias (optional)" placeholder="Short name" value={alias} onChangeText={setAlias} />
        <View className="flex-row items-center justify-between">
          <Text className="font-semibold" style={{ color: theme.text }}>Credits</Text>
          <Text className="text-sm" style={{ color: theme.textSecondary }}>{2 * credits + 1} bunks allowed</Text>
        </View>
        <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((value) => (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ checked: credits === value }}
              onPress={() => {
                if (credits !== value) haptic("selection");
                setCredits(value);
              }}
              className="h-11 w-11 items-center justify-center rounded-full"
              style={{ backgroundColor: credits === value ? theme.amberSoft : theme.group }}
            >
              <Text className="font-semibold" style={{ color: credits === value ? theme.onAmber : theme.text }}>{value}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <Text className="font-semibold" style={{ color: theme.text }}>Course colour</Text>
        <View className="flex-row flex-wrap gap-1">
          {Colors.courseColors.map((value, index) => (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={`Course colour ${index + 1}`}
              accessibilityState={{ checked: color === value }}
              onPress={() => {
                if (color !== value) haptic("selection");
                setColor(value);
              }}
              className="h-11 w-11 items-center justify-center"
            >
              <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: value }}>
                {value === color && <Ionicons name="checkmark" size={22} color={Colors.black} />}
              </View>
            </Pressable>
          ))}
        </View>
      </KeyboardAwareScrollView>
      <Button title={course ? "Save changes" : "Add course"} disabled={!courseName.trim() || credits < 1 || credits > 10} onPress={save} />
      {course && confirm && (
        <ConfirmModal
          visible
          title={removeLabel}
          message={course.isCustomCourse ? "This deletes the course and its bunk records." : "You can restore the course from Changes."}
          confirmText={course.isCustomCourse ? "Delete" : "Drop"}
          variant="destructive"
          icon="trash-outline"
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            onDelete(course);
            onClose();
          }}
        />
      )}
    </PopupSheet>
  );
}
