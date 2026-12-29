import { Button } from "@/components/ui/button";
import { SlideToConfirm } from "@/components/ui/slide-to-confirm";
import { Text } from "@/components/ui/text";
import { approvalFileUrl, decideApproval, getApproval } from "@/services/assistant";
import { dateLabel, dayLabel, timeLabel } from "@/utils/leave";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import type { Approval, ApprovalAction, ApprovalState } from "../../../shared/assistant";
import { AssistantPage, Facts, useTheme } from "./assistant-page";

type Rows = ComponentProps<typeof Facts>["rows"];

const QUESTION: Record<ApprovalAction["kind"], string> = {
  assignment: "Submit this assignment?",
  feedback: "Send this feedback?",
  forumReply: "Post this reply?",
  leave: "Send this leave?",
  removeSubmission: "Remove this submission?",
  withdrawLeave: "Withdraw this leave?",
};
const SLIDE: Record<ApprovalAction["kind"], string> = {
  assignment: "Slide to submit",
  feedback: "Slide to send",
  forumReply: "Slide to post",
  leave: "Slide to send",
  removeSubmission: "Slide to remove",
  withdrawLeave: "Slide to withdraw",
};
/** What the student should know before sliding. */
const WARNING: Partial<Record<ApprovalAction["kind"], string>> = {
  forumReply: "Everyone in the course can read it",
  leave: "This goes to your advisor, who calls your parents",
  removeSubmission: "Your files leave the LMS. After the due date you may not be able to submit again",
};
/** Types a browser only shows. A web page opened from here could act as the student. */
const VIEWABLE = /^(application\/pdf|image\/(gif|jpeg|png|webp)|text\/plain)$/;
const OUTCOME: Record<Exclude<ApprovalState, "waiting">, string> = {
  declined: "Not sent",
  done: "Done",
  expired: "This request has expired",
  failed: "It was not sent",
  sending: "Sending",
};

const when = (at: number) => `${dayLabel(at).split(" ")[0]} ${dateLabel(at)}, ${timeLabel(at)}`;

function factsOf(action: ApprovalAction): Rows {
  if (action.kind === "assignment") {
    return [
      { icon: "document-text-outline", label: "Assignment", text: action.name },
      { icon: "book-outline", label: "Course", text: action.course },
      ...(action.dueAt ? [{
        icon: "time-outline" as const, label: "Due",
        text: action.dueAt < Date.now() ? `Late, it was due ${when(action.dueAt)}` : `Due ${when(action.dueAt)}`,
      }] : []),
      ...(action.text ? [{ icon: "create-outline" as const, label: "Your answer", text: action.text }] : []),
    ];
  }
  if (action.kind === "removeSubmission") {
    return [
      { icon: "document-text-outline", label: "Assignment", text: action.name },
      { icon: "book-outline", label: "Course", text: action.course },
      ...action.files.map((name) => ({ icon: "trash-outline" as const, label: "Removes", text: name })),
    ];
  }
  if (action.kind === "feedback") {
    return [
      { icon: "chatbox-ellipses-outline", label: "Form", text: action.title },
      { icon: "star-outline", label: "Rating", text: `${action.rating} of 5 for every rating` },
      { icon: "create-outline", label: "Your answer", text: action.text || "No comment" },
    ];
  }
  if (action.kind === "forumReply") {
    return [
      { icon: "chatbubbles-outline", label: "Discussion", text: action.topic },
      { icon: "person-outline", label: "Answers", text: `${action.author}: ${action.quote}` },
      { icon: "create-outline", label: "Your reply", text: action.text },
    ];
  }
  const trip: Rows = [
    { icon: "exit-outline", label: "Leave", text: `Leave ${when(action.exitAt)}` },
    { icon: "enter-outline", label: "Back", text: `Back ${when(action.returnAt)}` },
  ];
  if (action.kind === "withdrawLeave") return [...trip, { icon: "chatbubble-outline", label: "Reason", text: action.reason }];
  return [
    ...trip,
    { icon: "location-outline", label: "Place", text: action.destination },
    { icon: "chatbubble-outline", label: "Reason", text: action.reason },
    { icon: "call-outline", label: "Phone", text: action.phone },
  ];
}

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
  const names = new Set(sending.map(({ text }) => text));
  const earlier: Rows = action.kind === "assignment" && sending.length ? action.current.map((name) =>
    action.replace || names.has(name)
      ? { icon: "trash-outline", label: "Handed in before", text: `Replaces ${name}` }
      : { icon: "checkmark-outline", label: "Handed in before", text: `Keeps ${name}` }) : [];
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
        <Button title={action.kind === "removeSubmission" ? "Keep it" : "Don't send"} variant="ghost" disabled={busy} onPress={() => void decide(false)} />
      </View>
    </AssistantPage>
  );
}
