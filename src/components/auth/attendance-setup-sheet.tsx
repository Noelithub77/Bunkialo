import { PopupSheet } from "@/components/ui/popup-sheet";
import { LoginCredentialsStep } from "@/components/auth/login-credentials-step";
import { PortalChallengeStep } from "@/components/auth/portal-challenge-step";
import { login } from "@/services/auth/login";
import { getAttendanceCredentials } from "@/services/auth/secure-auth-storage";
import type { AuthLoginRequest } from "@/types";
import { useEffect, useState } from "react";
import { Pressable } from "react-native";
import { Text } from "@/components/ui/text";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

type ChallengeRequest = Extract<
  AuthLoginRequest,
  { provider: "attendancePortal"; mode: "totp" | "emailOtp" | "backupCode" }
>;

interface AttendanceSetupSheetProps {
  enabled: boolean;
}

export function AttendanceSetupSheet({ enabled }: AttendanceSetupSheetProps) {
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState<ChallengeRequest | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void getAttendanceCredentials()
      .then((credentials) => {
        if (active) setVisible(credentials === null);
      })
      .catch(() => {
        // Unreadable storage means the attendance account still needs setup.
        if (active) setVisible(true);
      });
    return () => {
      active = false;
    };
  }, [enabled]);

  const finish = (result: Awaited<ReturnType<typeof login>>): void => {
    if (result.status === "success") {
      setVisible(false);
    } else if (result.status === "challenge") {
      setChallenge({
        provider: "attendancePortal",
        mode: result.challenge,
        intermediate: result.intermediate,
        code: "",
      });
    } else {
      setError(result.message);
    }
  };

  const submit = async (): Promise<void> => {
    setLoading(true);
    setError(null);
    const result = await login(
      challenge
        ? { ...challenge, code: code.trim() }
        : {
            provider: "attendancePortal",
            mode: "password",
            email: email.trim(),
            password,
          },
    );
    setLoading(false);
    finish(result);
  };

  return (
    <PopupSheet visible={visible} onClose={() => setVisible(false)} darkSurface>
      <KeyboardAwareScrollView
        contentContainerClassName="pt-1"
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
        showsVerticalScrollIndicator={false}
      >
        {challenge ? (
          <PortalChallengeStep
            mode={challenge.mode}
            code={code}
            error={error}
            loading={loading}
            onCodeChange={setCode}
            onSubmit={() => void submit()}
            onUseBackupCode={() =>
              setChallenge(
                challenge ? { ...challenge, mode: "backupCode" } : null,
              )
            }
          />
        ) : (
          <LoginCredentialsStep
            accountLabel="Attendance setup"
            identifier={email}
            identifierLabel="Institute email"
            identifierType="email-address"
            password={password}
            error={error}
            loading={loading}
            submitLabel="Connect"
            onIdentifierChange={setEmail}
            onPasswordChange={setPassword}
            onSubmit={() => void submit()}
          />
        )}
        <Pressable
          onPress={() => setVisible(false)}
          className="mt-4 items-center py-2"
        >
          <Text className="text-sm text-zinc-400">Not now</Text>
        </Pressable>
      </KeyboardAwareScrollView>
    </PopupSheet>
  );
}
