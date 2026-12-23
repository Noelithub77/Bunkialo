/** Comfortable attendance, shown in green. */
export const SAFE_PERCENT = 80;
/** What the attendance portal asks for in every course. */
export const REQUIRED_PERCENT = 65;

/** The attendance percentage after missing this many more classes. */
export const percentAfterSkipping = (attended: number, total: number, skipped: number) =>
  Math.round((attended * 100) / (total + skipped));

/** How many more classes in a row can be missed before attendance drops below a percentage. */
export const skipsLeft = (attended: number, total: number, required: number) =>
  Math.max(0, Math.floor((attended * 100) / required) - total);
