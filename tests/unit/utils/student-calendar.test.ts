import { expect, test } from "vitest";
import { isClassDay } from "@/utils/class-days";
import { examCountdown } from "@/utils/exam-countdown";
import { calendarFor } from "@/utils/student-calendar";

const runs = (date: string, semester?: number) => {
  const { terms, events } = calendarFor(semester);
  return isClassDay(date, terms, events);
};

test("first years start later and go on through the seniors' exams", () => {
  expect([runs("2027-01-01", 2), runs("2027-01-01", 6)]).toEqual([false, true]);
  expect([runs("2027-04-08", 2), runs("2027-04-08", 6)]).toEqual([true, false]);
  expect([runs("2027-04-09", 2), runs("2027-03-23", 2)]).toEqual([false, false]);
});

test("each group counts down only to its own exams", () => {
  expect(examCountdown(calendarFor(2).events, "2027-02-02")).toBeNull();
  expect(examCountdown(calendarFor(2).events, "2027-02-18")).toMatchObject({ title: "Mid sems", days: 1 });
  expect(examCountdown(calendarFor(4).events, "2027-02-18")).toBeNull();
});

test("an unknown semester keeps the seniors' dates", () => {
  expect(runs("2026-12-21")).toBe(true);
});
