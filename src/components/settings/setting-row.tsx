import type { Colors } from "@/constants/theme";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

type Theme = typeof Colors.light;

export function SettingsGroup({ title, aside, theme, children }: {
  title?: string;
  /** Sits at the right of the title and is about the whole group. */
  aside?: ReactNode;
  theme: Theme;
  children: ReactNode;
}) {
  return (
    <View className="gap-2">
      {title && (
        <View className="mx-4 flex-row items-center justify-between gap-3">
          <Text accessibilityRole="header" className="text-sm font-semibold" style={{ color: theme.textSecondary }}>
            {title}
          </Text>
          {aside}
        </View>
      )}
      <View className="overflow-hidden rounded-3xl border py-1" style={{ backgroundColor: theme.sheet, borderColor: theme.sheetBorder }}>
        {children}
      </View>
    </View>
  );
}

export function RowDivider({ theme }: { theme: Theme }) {
  return <View className="ml-16 mr-4 h-px" style={{ backgroundColor: theme.sheetBorder }} />;
}

type SettingRowProps = {
  danger?: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  detail?: string;
  value?: string;
  loading?: boolean;
  onPress?: () => void;
  rightElement?: ReactNode;
  theme: Theme;
};

export function SettingRow({ danger, icon, label, detail, value, loading, onPress, rightElement, theme }: SettingRowProps) {
  const content = (
    <>
      <View
        className="h-9 w-9 items-center justify-center rounded-full border"
        style={{ borderColor: danger ? theme.dangerInk + "55" : theme.sheetBorder }}
      >
        <Ionicons name={icon} size={18} color={danger ? theme.dangerInk : theme.amberInk} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="text-[15px] font-medium" style={{ color: danger ? theme.dangerInk : theme.text }}>
          {label}
        </Text>
        {detail && <Text className="text-[13px] leading-5" style={{ color: theme.textSecondary }}>{detail}</Text>}
      </View>
      {value && <Text className="text-sm" style={{ color: theme.textSecondary }}>{value}</Text>}
      {loading ? <ActivityIndicator size="small" color={theme.amberInk} /> : rightElement ?? (
        onPress && <Ionicons name="chevron-forward" size={16} color={theme.textSecondary} />
      )}
    </>
  );
  const row = "min-h-14 flex-row items-center gap-3 px-4 py-2.5";
  if (!onPress) return <View className={row}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: loading }}
      className={row}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
      onPress={onPress}
      disabled={loading}
    >
      {content}
    </Pressable>
  );
}
