import { expect, test, vi } from "vitest";
import type { CourseAttendance, CourseBunkData, TimetablePreferences, TimetableSlot } from "@/types";
import { decideChange, resolveTimetableChanges } from "@/utils/timetable-changes";
import { pendingPeriods, resolveTimetable } from "@/utils/published-timetable";

vi.mock("@/constants/theme", () => ({ Colors: { courseColors: ["#123456"] } }));
vi.mock("@/stores/attendance-store", () => ({
  useAttendanceStore: { getState: () => ({ courses: [] }) },
}));
vi.mock("@/stores/storage", () => ({
  zustandStorage: {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  },
}));

const { buildSyncedBunkState } = await import("@/stores/bunk-store-helpers");
const { useBunkStore } = await import("@/stores/bunk-store");
const { useTimetableStore } = await import("@/stores/timetable-store");

test("a legacy cache cannot show an edited class before the account timetable regenerates", async () => {
  const manual = {
    id: "custom", courseId: "custom-1", courseName: "Workshop",
    dayOfWeek: 1, startTime: "09:00", endTime: "10:00", sessionType: "regular",
    isManual: true, isCustomCourse: true,
  } satisfies TimetableSlot & { isManual: boolean; isCustomCourse: boolean };
  const even2027: TimetablePreferences = { batch: 2, sections: { ioe321: "B1" } };
  const state = { account: "2024BCS023", slots: [manual], even2027 };
  const migrate = useTimetableStore.persist.getOptions().migrate;
  expect(await migrate?.(state, 0)).toMatchObject({ account: state.account, slots: [], even2027 });
});

test("saving an empty setup restores batch four and reopens electives without losing Bunks courses", () => {
  const customId = useBunkStore.getState().addCustomCourse({
    courseName: "Workshop", alias: "Workshop", color: "#123456", credits: 1,
  });
  const store = useTimetableStore.getState();
  store.setTimetableAccount("2024BCD023");
  store.savePreferences({ source: "attendance", semester: 8, branch: "BEC", batch: 1, sections: { ioe321: "B1" } });
  store.savePreferences({});
  const { slots, account, even2027 } = useTimetableStore.getState();
  expect(slots).toContainEqual(expect.objectContaining({ courseCode: "CSS322", room: "AB-211" }));
  expect(pendingPeriods(resolveTimetable(account, even2027), 2)).toContainEqual(
    expect.objectContaining({ startTime: "09:30" }),
  );
  expect(slots.some((slot) => slot.courseId === customId)).toBe(false);
  expect(useBunkStore.getState().courses).toContainEqual(expect.objectContaining({ courseId: customId }));
});

test("attendance sync preserves an edited alias while updating a default course name", () => {
  const updated: CourseAttendance = {
    courseId: "1", courseCode: "CSE321", courseName: "Embedded Systems Design",
    termId: "even", attendanceCourseId: "1", lmsCourseId: null, mappingSource: "unresolved",
    attendanceModuleId: null, totalSessions: 0, attended: 0, present: 0, dlCredited: 0,
    dlOverflow: 0, percentage: 0, records: [], lastUpdated: 0,
  };
  function sync(alias: string) {
    const course: CourseBunkData = {
      courseId: "1", courseName: "Embedded Systems", bunks: [], isConfigured: true,
      isCustomCourse: false, config: { alias, courseCode: "CSE321", color: "#123456", credits: 4 },
    };
    return buildSyncedBunkState([updated], {
      courses: [course], hiddenCourses: {}, autoDropOptOutBySemester: {},
    }).courses[0].config?.alias;
  }
  expect(sync("Embedded")).toBe("Embedded");
  expect(sync("Embedded Systems")).toBe("Embedded Systems Design");
});

test("an approved weekly move survives offline regeneration but cannot follow another account", () => {
  const { setTimetableAccount, savePreferences } = useTimetableStore.getState();
  setTimetableAccount("2024BCD0023");
  const { slots, account } = useTimetableStore.getState();
  const records = ["2026-12-23", "2026-12-30"].map((exactDate) => ({
    exactDate, termId: "even", startTime: "11:30", endTime: "12:25",
  }));
  const { reviews } = resolveTimetableChanges(resolveTimetable(account), slots, [
    { courseId: "even-2027:CSE321", termId: "even", records },
  ], {}, new Date("2027-01-01T12:00:00Z"));
  savePreferences(decideChange({}, reviews[0], "apply"));
  setTimetableAccount(account);
  const moved = expect.objectContaining({ courseCode: "CSE321", dayOfWeek: 3, startTime: "11:30" });
  expect(useTimetableStore.getState().slots).toContainEqual(moved);
  setTimetableAccount("2024BCD0027");
  expect(useTimetableStore.getState().slots).not.toContainEqual(moved);
  expect(useTimetableStore.getState().changeReviews).toEqual([]);
});
