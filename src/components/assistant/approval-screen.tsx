import { Button } from "@/components/ui/button";
import { SlideToConfirm } from "@/components/ui/slide-to-confirm";
import { Text } from "@/components/ui/text";
import { approvalFileUrl, decideApproval, getApproval } from "@/services/assistant";
import { earlierFiles, factsOf, OUTCOME, QUESTION, refuseLabel, SLIDE, WARNING } from "@/utils/approval-words";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import type { Approval } from "../../../shared/assistant";
import { AssistantPage, Facts, useTheme } from "./assistant-page";

type Rows = ComponentProps<typeof Facts>["rows"];

/** Types a browser only shows. A web page opened from here could act as the student. */
const VIEWABLE = /^(application\/pdf|image\/(gif|jpeg|png|webp)|text\/plain)$/;

/** What an assistant wants to send. Nothing leaves without the student's full slide here. */
export function ApprovalScreen({ id }: { id: string }) {
  const theme = useTheme();
  const [approval, setApproval] = useState<Approval | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    getApproval(id)
      .then((found) => { if (active) setApproval(found); })
      .catch((failure: unknown) => { if (active) setError(failure instanceof Error ? failure.message : "Try again."); });
    return () => { active = false; };
  }, [id]);

  const decide = async (approve: boolean) => {
    setBusy(true);
    try {
      setApproval(await decideApproval(id, approve, files));
    } catch {
      // The answer was lost, not necessarily the request, so look before saying anything.
      setApproval(await getApproval(id).catch(() => approval));
    } finally {
      setBusy(false);
    }
  };

  if (!approval) {
    return (
      <AssistantPage title={error || "Opening the request"}>
        {error ? null : <ActivityIndicator color={theme.amberInk} />}
      </AssistantPage>
    );
  }
  const { action, message, state } = approval;
  if (state !== "waiting") {
    return (
      <AssistantPage title={OUTCOME[state]}>
        {state === "done" ? <Ionicons name="checkmark-circle" size={52} color={theme.goodInk} /> : null}
        {message ? <Text className="text-center text-[15px] leading-[21px]" style={{ color: theme.textSecondary }}>{message}</Text> : null}
        <Text className="text-center text-[14px]" style={{ color: theme.textSecondary }}>You can go back to your assistant.</Text>
      </AssistantPage>
    );
  }

  const sending: Rows = action.kind === "assignment" ? [
    ...action.files.map(({ name }, index) => ({
      icon: "attach-outline" as const, label: "File", open: () => void window.open(approvalFileUrl(id, index), "_blank", "noopener"), text: name,
    })),
    ...files.map((file) => ({
      icon: "attach-outline" as const, label: "File", text: file.name,
      ...(VIEWABLE.test(file.type) ? { open: () => void window.open(URL.createObjectURL(file), "_blank", "noopener") } : null),
    })),
  ] : [];
  const earlier = earlierFiles(action, sending.map(({ text }) => text));
  const empty = action.kind === "assignment" && !action.text && sending.length === 0;
  return (
    <AssistantPage title={QUESTION[action.kind]}>
      <Facts rows={[...factsOf(action), ...sending, ...earlier]} />
      {action.kind === "assignment" && action.acceptsFiles ? (
        <>
          <input
            ref={picker} type="file" multiple hidden
            onChange={({ target }) => {
              const picked = [...(target.files ?? [])];
              setFiles((current) => [...current, ...picked]);
              target.value = "";
            }}
          />
          <Pressable accessibilityRole="button" className="flex-row items-center gap-2 py-1" disabled={busy} onPress={() => picker.current?.click()}>
            <Ionicons name="add-circle-outline" size={20} color={theme.amberInk} />
            <Text className="text-[15px] font-semibold" style={{ color: theme.amberInk }}>Add a file</Text>
          </Pressable>
        </>
      ) : null}
      {WARNING[action.kind] ? (
        <Text className="text-center text-[13px] leading-5" style={{ color: theme.textSecondary }}>{WARNING[action.kind]}</Text>
      ) : null}
      <View className="w-full gap-2">
        {busy ? (
          <View className="h-14 items-center justify-center"><ActivityIndicator color={theme.amberInk} /></View>
        ) : empty ? null : (
          <SlideToConfirm label={SLIDE[action.kind]} onConfirm={() => void decide(true)} />
        )}
        <Button title={refuseLabel(action)} variant="ghost" disabled={busy} onPress={() => void decide(false)} />
      </View>
    </AssistantPage>
  );
}
