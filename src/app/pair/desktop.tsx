import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SheetIconButton } from "@/components/ui/popup-sheet";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { getCredentials } from "@/services/auth/lms-auth";
import { getAttendanceCredentials } from "@/services/auth/secure-auth-storage";
import { desktopPairingText } from "@/services/desktop-pairing";
import { useAuthStore } from "@/stores/auth-store";
import Ionicons from "@expo/vector-icons/Ionicons";
import { copyText } from "@/utils/copy-text";
import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "@/components/ui/text";

export default function DesktopPairingScreen() {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [copying, setCopying] = useState(false);
  const [error, setError] = useState("");
  const username = useAuthStore((state) => state.username);

  async function copyPasswords() {
    setCopying(true);
    setError("");
    try {
      const [lms, attendance] = await Promise.all([getCredentials(), getAttendanceCredentials()]);
      const auth = useAuthStore.getState();
      if (!auth.isLoggedIn || auth.username !== username) return;
      const text = desktopPairingText(username, lms, attendance);
      if (!text) {
        setError("Sign in to both accounts on this device in Settings.");
        return;
      }
      if (await copyText(text)) {
        Toast.show("Passwords copied", { type: "success" });
      } else {
        setError("Allow clipboard access and try again.");
      }
    } catch {
      setError("Couldn't copy passwords. Check your accounts and clipboard permissions.");
    } finally {
      setCopying(false);
    }
  }

  return (
    <Container>
      <ScrollView contentContainerClassName="mx-auto w-full max-w-xl gap-6 px-4 pb-10 pt-3">
        <View className="flex-row items-center gap-3">
          <SheetIconButton
            icon="arrow-back"
            label="Back"
            onPress={() => router.canGoBack() ? router.back() : router.replace("/settings")}
          />
          <Text accessibilityRole="header" className="text-2xl font-semibold" style={{ color: theme.text }}>
            Pair desktop
          </Text>
        </View>
        <View className="gap-4 rounded-3xl border p-5" style={{ borderColor: theme.sheetBorder, backgroundColor: theme.sheet }}>
          <View className="flex-row items-center gap-3">
            <Ionicons name="desktop-outline" size={22} color={theme.amberInk} />
            <Text className="text-lg font-semibold" style={{ color: theme.text }}>Omarchy</Text>
          </View>
          <Text className="text-base leading-6" style={{ color: theme.text }}>
            This copies your LMS and attendance passwords to the clipboard. Paste them only into the Bunkialo plugin on a trusted desktop.
          </Text>
          {error && <Text accessibilityRole="alert" style={{ color: theme.dangerInk }}>{error}</Text>}
          <Button title="Copy passwords" onPress={copyPasswords} loading={copying} />
        </View>
        <Text className="px-3 text-sm leading-5" style={{ color: theme.textSecondary }}>
          Choose Unpair in the desktop plugin to remove its saved copy. Other copies still work until you change your passwords.
        </Text>
      </ScrollView>
    </Container>
  );
}
