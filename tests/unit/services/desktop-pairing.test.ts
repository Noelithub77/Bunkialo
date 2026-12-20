import { expect, test } from "vitest";
import { desktopPairingText } from "@/services/desktop-pairing";
import type { AttendanceCredentials, Credentials } from "@/types";

const lms: Credentials = { username: "2024BCD001", password: 'example"1' };
const attendance: AttendanceCredentials = { email: "student@example.org", password: "example2" };

test("pairing refuses saved credentials from a different signed-in account", () => {
  expect(desktopPairingText("2024BCD002", lms, attendance)).toBeNull();
});

test("the desktop plugin gets the LMS entry first even when the email sorts before it", () => {
  const account = { ...attendance, email: "1@example.org" };
  expect(desktopPairingText("2024bcd001", lms, account)).toBe(
    '{"2024BCD001":"example\\"1","1@example.org":"example2"}',
  );
});
