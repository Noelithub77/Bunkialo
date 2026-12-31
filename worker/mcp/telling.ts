// How answers are written for an assistant: in as few tokens as say the same. A line break in a course page,
// file or notice is escaped or set in by a space, so its text cannot pass for the heading of another answer.

type Row = Record<string, unknown>;

const isRow = (value: unknown): value is Row => typeof value === "object" && value !== null && !Array.isArray(value);
const isRows = (value: unknown): value is Row[] => Array.isArray(value) && value.length > 0 && value.every(isRow);
/** What is empty is left out. An empty list still says that there is nothing. */
const said = (row: Row) => Object.entries(row).filter(([, value]) => value !== undefined && value !== null && value !== "");

const BREAK = /\r\n|[\r\n\v\f\u0085\u2028\u2029]/g;
/** On one line. JSON has escaped its own tabs and backslashes already. */
const cell = (value: unknown): string => (typeof value === "string"
  ? value.replace(/\\/g, "\\\\").replace(/\t/g, "\\t")
  : JSON.stringify(value)).replace(BREAK, "\\n");
/** Longer text keeps its lines, each set in by one space. */
const block = (text: string): string => text.replace(BREAK, "\n").split("\n").map((line) => ` ${line}`).join("\n");

/** Names what every row has once, at the top. What only some have follows as JSON. */
function table(rows: Row[]): string[] {
  const all = rows.map(said);
  const shared = all[0].map(([name]) => name).filter((name) => all.every((row) => row.some(([other]) => other === name)));
  const some = all.some((row) => row.length > shared.length);
  return [[...shared, ...(some ? ["more"] : [])].join("\t"), ...all.map((row) => {
    const known = new Map(row);
    const more = row.filter(([name]) => !shared.includes(name));
    return [...shared.map((name) => cell(known.get(name))), ...(more.length ? [cell(Object.fromEntries(more))] : [])].join("\t");
  })];
}

const lines = (row: Row): string[] => said(row).flatMap(([name, value]) => {
  if (isRows(value)) {
    // Rows that hold rows, such as the days of a week, each become a part of their own.
    const parts = value.some((one) => Object.values(one).some(isRows));
    return parts ? value.flatMap((one) => [`# ${name}`, ...lines(one)]) : [`${name}:`, ...table(value)];
  }
  if (typeof value === "string") return [value.search(BREAK) < 0 ? `${name}: ${value}` : `${name}:\n${block(value)}`];
  if (Array.isArray(value) && !value.length) return [`${name}: none`];
  if (isRow(value) && Object.values(value).some((one) => isRows(one))) return [`# ${name}`, ...lines(value)];
  return [`${name}: ${cell(value)}`];
});

export const told = (value: Row): string => lines(value).join("\n");
