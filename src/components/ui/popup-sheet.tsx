import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps, ReactNode } from "react";
import { Modal, Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

type Icon = ComponentProps<typeof Ionicons>["name"];

interface PopupSheetProps {
  visible?: boolean;
  title?: string;
  icon?: Icon;
  destructive?: boolean;
  onClose: () => void;
  action?: ReactNode;
  children: ReactNode;
  darkSurface?: boolean;
}

export function SheetIconButton({ icon, label, onPress }: {
  icon: Icon;
  label: string;
  onPress: () => void;
}) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      className="h-11 w-11 items-center justify-center rounded-full border active:opacity-60"
      style={{ backgroundColor: theme.sheet, borderColor: theme.sheetBorder }}
    >
      <Ionicons name={icon} size={19} color={theme.textSecondary} />
    </Pressable>
  );
}

export function PopupSheet({
  visible = true, title, icon, destructive, onClose, action, children, darkSurface,
}: PopupSheetProps) {
  const scheme = useColorScheme();
  const dark = darkSurface || scheme === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const insets = useSafeAreaInsets();
  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View
        className="flex-1 items-center justify-end px-3 md:justify-center"
        style={{
          paddingTop: Math.max(12, insets.top),
          paddingBottom: Math.max(12, insets.bottom),
          backgroundColor: dark ? "rgba(0,0,0,0.64)" : "rgba(32,23,14,0.36)",
        }}
      >
        <Pressable className="absolute inset-0" accessible={false} onPress={onClose} />
        <View
          className="max-h-[94%] w-full max-w-[520px] shrink rounded-3xl border px-5 pb-5 pt-3"
          style={{
            backgroundColor: theme.sheet,
            borderColor: theme.sheetBorder,
            shadowColor: Colors.black,
            shadowOpacity: dark ? 0.32 : 0.14,
            shadowRadius: 24,
            shadowOffset: { width: 0, height: 10 },
            elevation: 12,
          }}
        >
          <View className="mb-4 h-1 w-9 self-center rounded-full" style={{ backgroundColor: theme.textSecondary, opacity: 0.45 }} />
          {title && (
            <View className="mb-4 flex-row items-center gap-2">
              {icon && (
                <View
                  className="mr-1 h-10 w-10 items-center justify-center rounded-full"
                  style={{ backgroundColor: destructive ? Colors.status.danger + "20" : theme.amberSoft }}
                >
                  <Ionicons name={icon} size={21} color={destructive ? theme.dangerInk : theme.onAmber} />
                </View>
              )}
              <Text accessibilityRole="header" className="flex-1 text-xl font-semibold tracking-tight" style={{ color: theme.text }}>
                {title}
              </Text>
              {action}
              <SheetIconButton icon="close" label="Close" onPress={onClose} />
            </View>
          )}
          {children}
        </View>
      </View>
    </Modal>
  );
}
