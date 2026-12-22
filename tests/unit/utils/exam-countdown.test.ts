import { expect, test } from "vitest";
import { ACADEMIC_EVENTS } from "@/data/acad-cal";
import { examCountdown } from "@/utils/exam-countdown";

test("counts down to the first exam, then to the last, and never for repeat exams", () => {
  expect(examCountdown(ACADEMIC_EVENTS, "2027-03-17")).toBeNull();
  expect(examCountdown(ACADEMIC_EVENTS, "2027-03-18")).toEqual({ title: "End sems", days: 14, started: false });
  expect(examCountdown(ACADEMIC_EVENTS, "2027-04-01")).toEqual({ title: "End sems", days: 13, started: true });
  expect(examCountdown(ACADEMIC_EVENTS, "2027-04-14")).toEqual({ title: "End sems", days: 0, started: true });
  expect(examCountdown(ACADEMIC_EVENTS, "2027-04-15")).toBeNull();
  expect(examCountdown(ACADEMIC_EVENTS, "2027-05-20")).toBeNull();
});
