import { studentSemester } from "@/utils/published-timetable";
import { calendarFor } from "@/utils/student-calendar";
import { useTimetableStore } from "./timetable-store";

/** The college calendar for the student's own semester. */
export const useStudentCalendar = () =>
  useTimetableStore(({ account, even2027 }) => calendarFor(studentSemester(account, even2027)));

/** The same outside React. The timetable store must have been read first. */
export function studentCalendar() {
  const { account, even2027 } = useTimetableStore.getState();
  return calendarFor(studentSemester(account, even2027));
}
