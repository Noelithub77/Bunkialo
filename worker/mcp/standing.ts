import { SAFE_PERCENT } from "../../src/utils/attendance-limits";

/** Where a course stands against 80%, in whole classes. */
export function attendanceStanding(present: number, total: number) {
  // Whole numbers throughout, as 0.8 is not exact and would lose a class at exactly 80%.
  const spare = Math.floor((present * 100 - total * SAFE_PERCENT) / SAFE_PERCENT);
  return {
    attended: present,
    can_miss: Math.max(0, spare),
    must_attend: Math.max(0, Math.ceil((total * SAFE_PERCENT - present * 100) / (100 - SAFE_PERCENT))),
    percent: total ? Math.round((present / total) * 1000) / 10 : null,
    total,
  };
}
