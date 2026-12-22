import { Input } from "@/components/ui/input";
import { PillButton } from "@/components/ui/pill-button";
import { PopupSheet } from "@/components/ui/popup-sheet";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { NAME_LENGTH } from "@/utils/free-together";
import { useState } from "react";
import { Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

/** Asks what friends should call you, the first time you share. */
export function NameSheet({ onSave, onClose }: { onSave: (name: string) => void; onClose: () => void }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [name, setName] = useState("");
  const save = () => {
    if (name.trim()) onSave(name.trim());
  };
  return (
    <PopupSheet title="Your name" onClose={onClose}>
      <KeyboardAwareScrollView keyboardShouldPersistTaps="handled" bottomOffset={96}>
        <View className="gap-4 pb-2">
          <Input
            autoFocus accessibilityLabel="Your name" placeholder="What friends call you" maxLength={NAME_LENGTH} value={name}
            onChangeText={setName} returnKeyType="done" onSubmitEditing={save}
          />
          <Text className="text-[13px] leading-5" style={{ color: theme.textSecondary }}>
            Friends see when you have class, not which class.
          </Text>
          <PillButton label="Share" icon="share-social-outline" onPress={save} />
        </View>
      </KeyboardAwareScrollView>
    </PopupSheet>
  );
}
