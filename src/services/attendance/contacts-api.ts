import type { PortalContacts } from "@/types";
import { attendanceClient } from "./attendance-api";
import { contactsSchema } from "./contacts-schema";

export async function getContacts(): Promise<PortalContacts> {
  return contactsSchema.parse((await attendanceClient.get("/api/students/me/contacts")).data);
}
