import {
  Pressable,
  ActivityIndicator,
  ViewStyle,
} from "react-native";
import { Text } from "@/components/ui/text";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

interface ButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  style?: ViewStyle;
  className?: string;
}

export function Button({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = "primary",
  style,
  className,
}: ButtonProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const isDisabled = disabled || loading;

  const theme = isDark ? Colors.dark : Colors.light;
  const backgroundColor = {
    primary: "#FFBF54",
    secondary: theme.group,
    danger: Colors.status.danger + "1F",
    ghost: "transparent",
  }[variant];
  const color = variant === "primary" ? "#301D00"
    : variant === "danger" ? theme.dangerInk : theme.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={onPress}
      disabled={isDisabled}
      className={`min-h-12 flex-row items-center justify-center rounded-full px-4 py-3 active:opacity-75 ${className ?? ""}`}
      style={[
        variant === "secondary" ? { borderWidth: 1, borderColor: theme.sheetBorder } : undefined,
        { backgroundColor, opacity: isDisabled ? 0.5 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <Text className="shrink text-center text-[15px] font-semibold" style={{ color }}>{title}</Text>
      )}
    </Pressable>
  );
}
