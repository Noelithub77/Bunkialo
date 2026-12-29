import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { haptic } from "@/utils/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { PopupSheet } from "@/components/ui/popup-sheet";
import { Pressable, ScrollView } from "react-native";
import { Text } from "@/components/ui/text";

interface SelectionOption {
  label: string;
  value: string | number;
}

interface SelectionModalProps {
  visible: boolean;
  title: string;
  message?: string;
  options: SelectionOption[];
  selectedValue?: string | number;
  icon?: keyof typeof Ionicons.glyphMap;
  onClose: () => void;
  onSelect: (value: string | number) => void;
}

export function SelectionModal({
  visible,
  title,
  message,
  options,
  selectedValue,
  icon,
  onClose,
  onSelect,
}: SelectionModalProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const handleSelect = (value: string | number) => {
    if (value !== selectedValue) haptic("selection");
    onSelect(value);
    onClose();
  };

  return (
    <PopupSheet visible={visible} title={title} icon={icon} onClose={onClose}>
      <ScrollView contentContainerClassName="gap-1.5">
        {message && (
          <Text className="mb-2 text-sm leading-5" style={{ color: theme.textSecondary }}>
            {message}
          </Text>
        )}
        {options.map((option) => {
          const selected = selectedValue === option.value;
          const selector = selectedValue !== undefined;
          const ink = selected ? theme.onAmber : theme.text;
          return (
            <Pressable
              key={option.value}
              accessibilityRole={selector ? "radio" : "button"}
              accessibilityState={selector ? { checked: selected } : undefined}
              className="min-h-12 flex-row items-center gap-2 rounded-xl px-4 py-3 active:opacity-70"
              style={{ backgroundColor: selected ? theme.amberSoft : theme.group }}
              onPress={() => handleSelect(option.value)}
            >
              <Text className="flex-1 text-[15px] font-medium" style={{ color: ink }}>{option.label}</Text>
              <Ionicons
                name={selected ? "checkmark-circle" : selector ? "ellipse-outline" : "chevron-forward"}
                size={20}
                color={selected ? ink : theme.textSecondary}
              />
            </Pressable>
          );
        })}
      </ScrollView>
    </PopupSheet>
  );
}
