import type { Faculty, HostelGroup, LeaveRequest, LeaveReviewer, PortalContact, PortalContacts } from "@/types";
import { dateLabel, dayLabel, requestTrip, timeLabel } from "./leave";

const sameEmail = (a: string | null, b: string) => a?.toLowerCase() === b.toLowerCase();

/** The college's page for someone the portal names. */
export const facultyOf = (contact: PortalContact, faculties: Faculty[]) =>
  faculties.find(({ contact: { email } }) => sameEmail(email, contact.email)) ?? null;

/** The hostel group these wardens look after. The portal's own hostel codes are not on the college website. */
export function hostelGroupOf({ wardens }: PortalContacts, groups: HostelGroup[], faculties: Faculty[]): HostelGroup | null {
  const ids = wardens.flatMap((warden) => facultyOf(warden, faculties)?.id ?? []);
  const shared = ({ wardenIds }: HostelGroup) => wardenIds.filter((id) => ids.includes(id)).length;
  return groups.reduce<HostelGroup | null>((best, group) => shared(group) > (best ? shared(best) : 0) ? group : best, null);
}

/** Who can be written to about a request that waits for this reviewer. */
export function reviewerContacts(contacts: PortalContacts | null, reviewer: LeaveReviewer): PortalContact[] {
  if (!contacts) return [];
  if (reviewer === "warden") return contacts.wardens;
  const one = reviewer === "advisor" ? contacts.advisor : reviewer === "hod" ? contacts.hod : null;
  return one ? [one] : [];
}

/** A ready email about a request. The student reads it and sends it from their own mail app. */
export function leaveMailUrl(to: PortalContact, request: LeaveRequest, rollNumber: string | null): string {
  const { exitAt, returnAt } = requestTrip(request);
  const moment = (time: number) => `${dayLabel(time).split(" ")[0]} ${dateLabel(time)}, ${timeLabel(time)}`;
  const body = [
    `Dear ${to.name},`,
    "My leave request is waiting for your approval on the attendance portal.",
    [`Leaving: ${moment(exitAt)}`, `Back: ${moment(returnAt)}`, request.reason && `Reason: ${request.reason}`].filter(Boolean).join("\r\n"),
    "Could you please look at it when you have time?",
    ["Thank you,", rollNumber?.toUpperCase()].filter(Boolean).join("\r\n"),
  ].join("\r\n\r\n");
  const subject = `Leave request, ${dateLabel(exitAt)} to ${dateLabel(returnAt)}`;
  return `mailto:${encodeURIComponent(to.email).replace("%40", "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
