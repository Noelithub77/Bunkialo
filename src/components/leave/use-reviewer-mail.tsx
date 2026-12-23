import { SelectionModal } from "@/components/modals/selection-modal";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { faculties } from "@/data/faculty";
import { useAuthStore } from "@/stores/auth-store";
import { usePortalContactsStore } from "@/stores/portal-contacts-store";
import type { LeaveRequest, PortalContact } from "@/types";
import type { LeaveState } from "@/utils/leave";
import { facultyOf, leaveMailUrl, reviewerContacts } from "@/utils/portal-contacts";
import { useEffect, useState } from "react";
import { Linking } from "react-native";
import { REVIEWERS } from "./reviewers";

const describe = (person: PortalContact) => {
  const known = facultyOf(person, faculties);
  const role = known?.hostelRoles?.[0]?.role;
  return { name: known?.name ?? person.name, role };
};

/** Writes to whoever has the request now. With several wardens, the student picks one first. */
export function useReviewerMail(request: LeaveRequest | undefined, state: LeaveState | undefined) {
  const contacts = usePortalContactsStore((store) => store.contacts);
  const username = useAuthStore((store) => store.username);
  const [picking, setPicking] = useState(false);
  const waiting = state?.kind === "review" ? state.waiting : null;
  useEffect(() => {
    if (waiting) void usePortalContactsStore.getState().load();
  }, [waiting]);
  const people = waiting ? reviewerContacts(contacts, waiting) : [];
  if (!request || !waiting || people.length === 0) return null;

  const write = (person: PortalContact) => {
    Linking.openURL(leaveMailUrl({ ...person, name: describe(person).name }, request, username))
      .catch(() => Toast.show("Could not open your mail app", { type: "error" }));
  };
  return {
    label: `Mail ${waiting === "advisor" ? "your" : "the"} ${REVIEWERS[waiting]}`,
    open: () => people.length === 1 ? write(people[0]) : setPicking(true),
    picker: people.length > 1 && (
      <SelectionModal
        visible={picking} title="Mail which warden?" icon="mail-outline"
        options={people.map((person) => {
          const { name, role } = describe(person);
          return { value: person.email, label: role ? `${name}, ${role.toLowerCase()}` : name };
        })}
        onClose={() => setPicking(false)}
        onSelect={(email) => {
          const person = people.find((item) => item.email === email);
          if (person) write(person);
        }}
      />
    ),
  };
}
