import { ACADEMIC_EVENTS, ACADEMIC_TERMS } from "@/data/acad-cal";
import type { AcademicEvent, AcademicTermInfo } from "@/types";

export interface StudentCalendar {
  terms: AcademicTermInfo[];
  events: AcademicEvent[];
}

const calendars = new Map<number, StudentCalendar>();

/** The college calendar for one semester. First years have their own class and exam dates. An unknown semester follows the seniors. */
export function calendarFor(semester = 4): StudentCalendar {
  let calendar = calendars.get(semester);
  if (!calendar) {
    calendar = {
      terms: ACADEMIC_TERMS.map(({ semesterClasses, ...term }) => ({ ...term, classes: semesterClasses?.[semester] ?? term.classes })),
      events: ACADEMIC_EVENTS.filter(({ semesters }) => !semesters || semesters.includes(semester)),
    };
    // Kept, so a screen gets the same lists on every render.
    calendars.set(semester, calendar);
  }
  return calendar;
}
