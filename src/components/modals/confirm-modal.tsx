import { Button } from "@/components/ui/button";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import Ionicons from "@expo/vector-icons/Ionicons";
import { PopupSheet } from "@/components/ui/popup-sheet";
import { ScrollView, View } from "react-native";
import { Text } from "@/components/ui/text";

type ConfirmVariant = "default" | "destructive";

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmVariant;
  icon?: keyof typeof Ionicons.glyphMap;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmModal({
  visible,
  title,
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "default",
  icon,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  return (
    <PopupSheet
      visible={visible}
      title={title}
      icon={icon}
      destructive={variant === "destructive"}
      onClose={onCancel}
    >
      <ScrollView>
        <Text className="text-base leading-6" style={{ color: theme.textSecondary }}>
          {message}
        </Text>
      </ScrollView>
      <View className="mt-5 flex-row gap-2">
        <Button title={cancelText} variant="secondary" onPress={onCancel} className="flex-1" />
        <Button
          title={confirmText}
          variant={variant === "destructive" ? "danger" : "primary"}
          onPress={onConfirm}
          className="flex-1"
          style={variant === "default" ? {
            backgroundColor: Colors.accent,
            borderWidth: 1,
            borderColor: isDark ? Colors.accent : "#C88608",
          } : undefined}
        />
      </View>
    </PopupSheet>
  );
}
