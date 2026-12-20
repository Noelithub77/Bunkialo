import { Colors } from "@/constants/theme";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

type SettingRowProps = {
  danger?: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  loading?: boolean;
  onPress?: () => void;
  rightElement?: ReactNode;
  theme: typeof Colors.light;
};

export const SettingRow = ({
  danger,
  icon,
  label,
  loading,
  onPress,
  rightElement,
  theme,
}: SettingRowProps) => (
  <Pressable
    className="min-h-14 flex-row items-center justify-between gap-2 px-4 py-3"
    style={({ pressed }) => ({
      backgroundColor:
        pressed && onPress ? theme.group : "transparent",
    })}
    onPress={onPress}
    disabled={loading || !onPress}
  >
    <View className="flex-1 flex-row items-center gap-3">
      <Ionicons
        name={icon}
        size={20}
        color={danger ? theme.dangerInk : theme.amberInk}
      />
      <Text
        className="shrink text-[15px]"
        style={{ color: danger ? theme.dangerInk : theme.text }}
      >
        {label}
      </Text>
    </View>
    {loading ? (
      <ActivityIndicator size="small" color={theme.textSecondary} />
    ) : rightElement ? (
      rightElement
    ) : onPress ? (
      <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
    ) : null}
  </Pressable>
);
