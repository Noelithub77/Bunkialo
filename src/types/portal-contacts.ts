export interface PortalContact {
  name: string;
  email: string;
}

/** The people the attendance portal lists for a student. */
export interface PortalContacts {
  advisor: PortalContact | null;
  wardens: PortalContact[];
  hod: PortalContact | null;
  hostel: { code: string; name: string } | null;
}
