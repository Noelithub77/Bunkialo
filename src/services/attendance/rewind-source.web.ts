import type { AcademicTermInfo } from "@/types";
import type { RewindSource } from "@/utils/rewind";

/** Our server reads the whole semester, so this is one request. */
export const fetchRewindSource = async (term: AcademicTermInfo): Promise<RewindSource> => {
  const response = await fetch(`/api/rewind?term=${encodeURIComponent(term.id)}`, { credentials: "same-origin" });
  if (!response.ok) throw new Error(`The semester could not be read (HTTP ${response.status}).`);
  return await response.json() as RewindSource;
};
