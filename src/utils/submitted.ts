import type { AssignmentDetails, TimelineEvent } from "@/types";

/** Assignments that left the list of upcoming work before they were due, so they were probably submitted. */
export const vanishedAssignments = (before: TimelineEvent[], after: TimelineEvent[], now: number) =>
  before.filter((event) =>
    event.modulename === "assign" && event.timesort * 1000 > now && !after.some(({ id }) => id === event.id));

/** "2 days early" from Moodle's status page, "" when it gives no time, or null when nothing was submitted. */
export function submittedText({ submissionStatusText, timeRemainingText }: Pick<AssignmentDetails, "submissionStatusText" | "timeRemainingText">) {
  if (!/^submitted/i.test(submissionStatusText?.trim() ?? "")) return null;
  const early = /submitted\s+(\d+ [a-z]+).*\bearly/i.exec(timeRemainingText ?? "")?.[1];
  return early ? `Submitted ${early.replace(/\bmins?\b/, "min")} early` : "Submitted";
}
