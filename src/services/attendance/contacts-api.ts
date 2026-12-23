import type { PortalContact, PortalContacts } from "@/types";
import { attendanceClient } from "./attendance-api";
import { expectRecord, expectString, makeParser } from "./attendance-schemas";

const person = (value: unknown): PortalContact => {
  const { name, email } = expectRecord(value, "contact");
  return { name: expectString(name, "contact name").trim(), email: expectString(email, "contact email").trim() };
};
const optional = <T>(value: unknown, parse: (value: unknown) => T) => value === null || value === undefined ? null : parse(value);

const contactsSchema = makeParser((value): PortalContacts => {
  const body = expectRecord(value, "contacts");
  const wardens = optional(body.wardens, (list) => expectRecord(list, "wardens").list);
  return {
    advisor: optional(body.facultyAdvisor, person),
    wardens: Array.isArray(wardens) ? wardens.map(person) : [],
    hod: optional(body.hod, person),
    hostel: optional(body.hostel, (hostel) => {
      const { code, name } = expectRecord(hostel, "hostel");
      return { code: expectString(code, "hostel code"), name: expectString(name, "hostel name") };
    }),
  };
});

export async function getContacts(): Promise<PortalContacts> {
  return contactsSchema.parse((await attendanceClient.get("/api/students/me/contacts")).data);
}
