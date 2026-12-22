import { expect, test, vi } from "vitest";
import type { CourseAttendance } from "@/types";

vi.mock("@/constants/theme", () => ({ Colors: { courseColors: ["#123456"] } }));
vi.mock("@/services/lms-courses", () => ({ fetchCourses: vi.fn() }));
vi.mock("@/services/attendance/attendance-api", () => ({}));
vi.mock("@/stores/course-link-store", () => ({
  useCourseLinkStore: { getState: () => ({ setIdentities: vi.fn() }) },
}));

const { syncAttendanceFromPayload } = await import("@/services/attendance/attendance-sync");
const { buildSyncedBunkState } = await import("@/stores/bunk-store-helpers");

const lastTerm: CourseAttendance = {
  courseId: "odd:ICS311",
  courseCode: "ICS311",
  courseName: "Artificial Intelligence",
  termId: "odd",
  attendanceCourseId: "ai",
  lmsCourseId: null,
  mappingSource: "unresolved",
  attendanceModuleId: null,
  totalSessions: 39,
  attended: 32,
  present: 32,
  dlCredited: 0,
  dlOverflow: 0,
  percentage: 82,
  records: [],
  lastUpdated: 1,
};
const terms = [
  { id: "even", name: "2026-27 Even", status: "ACTIVE" },
  { id: "odd", name: "2026-27 Odd", status: "CLOSED" },
];
const sync = (previous: CourseAttendance[], termList: unknown) =>
  syncAttendanceFromPayload(previous, {
    attendance: {
      byCourse: [{ courseId: "cloud", code: "CSE322", name: "Cloud Computing", total: 2, present: 2, percentage: 100 }],
    },
    lmsCourses: [],
    sessions: {},
    terms: termList,
  }).complete;
const nothingSaved = { courses: [], hiddenCourses: {}, autoDropOptOutBySemester: {} };

test("a new term hides the last one's courses, even when it starts before January", () => {
  const { hiddenCourses } = buildSyncedBunkState(sync([lastTerm], terms), nothingSaved);
  expect(Object.keys(hiddenCourses)).toEqual(["odd:ICS311"]);
});

test("a course restored by hand stays visible through later syncs of the term", () => {
  const { hiddenCourses } = buildSyncedBunkState(sync([lastTerm], terms), {
    ...nothingSaved,
    autoDropOptOutBySemester: { "odd:ICS311": "even" },
  });
  expect(hiddenCourses).toEqual({});
});

test("a missing term list does not save a known course twice", () => {
  const saved = sync([lastTerm], terms);
  const ids = (courses: CourseAttendance[]) => courses.map((course) => course.courseId);
  expect(ids(sync(saved, []))).toEqual(ids(saved));
});
