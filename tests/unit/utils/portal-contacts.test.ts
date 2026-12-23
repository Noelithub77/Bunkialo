import { faculties } from "@/data/faculty";
import { hostelGroups } from "@/data/hostels";
import type { LeaveRequest, PortalContact, PortalContacts } from "@/types";
import { hostelGroupOf, leaveMailUrl } from "@/utils/portal-contacts";
import { describe, expect, it } from "vitest";

const contacts = (wardens: PortalContact[]): PortalContacts => ({ advisor: null, wardens, hod: null, hostel: null });
const person = (id: string): PortalContact => {
  const found = faculties.find((faculty) => faculty.id === id);
  if (!found?.contact.email) throw new Error(`${id} has no email`);
  return { name: found.name, email: found.contact.email.toUpperCase() };
};

describe("hostelGroupOf", () => {
  it("finds the group from warden emails in any letter case", () => {
    expect(hostelGroupOf(contacts([person("dr-sivaiah-bellamkonda"), person("dr-sridhar-raj-s")]), hostelGroups, faculties)?.id).toBe("manimala");
  });
  it("chooses nothing when no warden is known, so the saved hostel stays", () => {
    expect(hostelGroupOf(contacts([{ name: "New", email: "new@example.com" }]), hostelGroups, faculties)).toBeNull();
  });
});

describe("leaveMailUrl", () => {
  it("keeps the whole reason when it holds characters that split a link", () => {
    const none = { at: null, comment: null };
    const request: LeaveRequest = {
      id: "1", advisorOnly: false, fromDate: "2026-12-25", toDate: "2026-12-27", exitAt: "2026-12-24T16:30:00", returnAt: "2026-12-28T11:30:00",
      workingDays: 0, reason: "Home & family? #1", destination: "Home", phone: "", status: "SUBMITTED", submittedAt: "2026-12-23T10:00:00",
      reviews: { advisor: none, warden: none, hod: none, dean: none }, exitedAt: null, returnedAt: null,
    };
    const url = new URL(leaveMailUrl({ name: "Dr. A", email: "a@example.com" }, request, "2024bcs0001"));
    expect(url.pathname).toBe("a@example.com");
    expect(url.searchParams.get("body")).toContain("Leaving: Thu 24 Dec, 4:30 pm\r\nBack: Mon 28 Dec, 11:30 am\r\nReason: Home & family? #1\r\n");
  });
});
