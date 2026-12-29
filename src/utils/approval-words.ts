import type { ApprovalAction, ApprovalState } from "../../shared/assistant";
import { dateLabel, dayLabel, timeLabel } from "./leave";

/** One line about what will be sent. `icon` is an Ionicons name. */
export interface ApprovalFact {
  icon:
    | "book-outline" | "call-outline" | "chatbox-ellipses-outline" | "chatbubble-outline" | "chatbubbles-outline"
    | "checkmark-outline" | "create-outline" | "document-text-outline" | "enter-outline" | "exit-outline"
    | "location-outline" | "person-outline" | "star-outline" | "time-outline" | "trash-outline";
  label: string;
  text: string;
}

export const QUESTION: Readonly<Record<ApprovalAction["kind"], string>> = {
  assignment: "Submit this assignment?",
  feedback: "Send this feedback?",
  forumReply: "Post this reply?",
  leave: "Send this leave?",
  removeSubmission: "Remove this submission?",
  withdrawLeave: "Withdraw this leave?",
};
export const SLIDE: Readonly<Record<ApprovalAction["kind"], string>> = {
  assignment: "Slide to submit",
  feedback: "Slide to send",
  forumReply: "Slide to post",
  leave: "Slide to send",
  removeSubmission: "Slide to remove",
  withdrawLeave: "Slide to withdraw",
};
/** What the student should know before sliding. */
export const WARNING: Readonly<Partial<Record<ApprovalAction["kind"], string>>> = {
  forumReply: "Everyone in the course can read it",
  leave: "This goes to your advisor, who calls your parents",
  removeSubmission: "Your files leave the LMS. After the due date you may not be able to submit again",
};
export const OUTCOME: Readonly<Record<Exclude<ApprovalState, "waiting">, string>> = {
  declined: "Not sent",
  done: "Done",
  expired: "This request has expired",
  failed: "It was not sent",
  sending: "Sending",
};
export const refuseLabel = ({ kind }: ApprovalAction): string => kind === "removeSubmission" ? "Keep it" : "Don't send";

/** `shift` moves times to campus time where the clock runs in UTC, as in the Worker. */
export function factsOf(action: ApprovalAction, shift = 0): ApprovalFact[] {
  const when = (at: number) => `${dayLabel(at + shift).split(" ")[0]} ${dateLabel(at + shift)}, ${timeLabel(at + shift)}`;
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
  const trip: ApprovalFact[] = [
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

/** What happens to the files handed in before, once the files called `sending` arrive. */
export function earlierFiles(action: ApprovalAction, sending: string[]): ApprovalFact[] {
  if (action.kind !== "assignment" || sending.length === 0) return [];
  return action.current.map((name) => action.replace || sending.includes(name)
    ? { icon: "trash-outline", label: "Handed in before", text: `Replaces ${name}` }
    : { icon: "checkmark-outline", label: "Handed in before", text: `Keeps ${name}` });
}
