import { expect, test } from "vitest";
import type { TimelineEvent } from "@/types";
import { submittedText, vanishedAssignments } from "@/utils/submitted";

const text = (submissionStatusText: string | null, timeRemainingText: string | null = null) =>
  submittedText({ submissionStatusText, timeRemainingText });

test("only work Moodle calls submitted gets a tick", () => {
  expect(text("Submitted for grading", "Assignment was submitted 1 day 4 hours early")).toBe("Submitted 1 day early");
  expect(text("Submitted for grading", "Assignment was submitted 12 mins 5 secs early")).toBe("Submitted 12 min early");
  expect(text("Submitted for grading", "Assignment was submitted 2 hours late")).toBe("Submitted");
  expect(text("Draft (not submitted)", "2 hours remaining")).toBeNull();
  expect(text("No submissions have been made yet")).toBeNull();
  expect(text(null)).toBeNull();
});

test("work that passed its due time, or a quiz, is not taken for submitted", () => {
  const event = (id: number, timesort: number, modulename = "assign"): TimelineEvent => ({
    id, name: "", activityname: "", activitystr: "", modulename, instance: 1, eventtype: "due", timestart: timesort, timesort,
    overdue: false, url: "", purpose: "", course: { id: 1, fullname: "", shortname: "", viewurl: "" },
    action: { name: "", url: "", actionable: true },
  });
  const before = [event(1, 200), event(2, 200), event(3, 50), event(4, 200, "quiz")];
  expect(vanishedAssignments(before, [event(2, 200)], 100_000).map(({ id }) => id)).toEqual([1]);
});
