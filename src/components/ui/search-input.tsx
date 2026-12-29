import { appFont } from "@/components/ui/text";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import Ionicons from "@expo/vector-icons/Ionicons";
import { forwardRef, type ComponentRef } from "react";
import {
  Pressable,
  TextInput,
  type TextInputProps,
  useWindowDimensions,
  View,
} from "react-native";

interface SearchInputProps extends TextInputProps {
  onClear?: () => void;
  focused?: boolean;
}

export const SearchInput = forwardRef<ComponentRef<typeof TextInput>, SearchInputProps>(
  function SearchInput({ onClear, focused = false, style, value, ...props }, ref) {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === "dark";
    const theme = isDark ? Colors.dark : Colors.light;
    const { width, fontScale } = useWindowDimensions();
    const compactLayout = width < 380;
    const largeText = fontScale > 1.1;
    const minHeight = largeText ? 64 : compactLayout ? 60 : 62;
    const horizontalPadding = compactLayout ? 14 : 16;
    const iconSize = largeText ? 20 : compactLayout ? 18 : 19;
    const inputFontSize = largeText ? 16 : compactLayout ? 14 : 15;
    const inputLineHeight = largeText ? 22 : compactLayout ? 18 : 20;

    const showClear = Boolean(value && onClear);

    return (
      <View
        className="relative justify-center rounded-[30px] border"
        style={{
          backgroundColor: isDark ? theme.background : Colors.gray[100],
          borderColor: focused ? theme.text : theme.border,
        }}
      >
        <TextInput
          ref={ref}
          className="w-full py-0 web:outline-none"
          style={[appFont,
            {
              minHeight: minHeight - 2,
              paddingLeft: horizontalPadding + iconSize + 12,
              paddingRight: showClear ? 52 : horizontalPadding,
              color: theme.text,
              fontSize: inputFontSize,
              lineHeight: inputLineHeight,
              textAlignVertical: "center",
              includeFontPadding: false,
            },
            style,
          ]}
          placeholderTextColor={theme.textSecondary}
          value={value}
          multiline={false}
          numberOfLines={1}
          {...props}
        />
        <View pointerEvents="none" className="absolute" style={{ left: horizontalPadding }}>
          <Ionicons name="search" size={iconSize} color={theme.textSecondary} />
        </View>
        {showClear && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            className="absolute right-1 h-11 w-11 items-center justify-center"
            onPress={onClear}
          >
            <Ionicons
              name="close-circle"
              size={iconSize}
              color={theme.textSecondary}
            />
          </Pressable>
        )}
      </View>
    );
  },
);
