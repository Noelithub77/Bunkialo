import { Toast } from "@/components/shared/ui/molecules/toast";
import { Linking } from "react-native";

const PORTAL = "https://attendance.iiitkottayam.ac.in";

const open = (path: string) => {
  Linking.openURL(PORTAL + path).catch(() => Toast.show("Could not open the attendance portal", { type: "error" }));
};

/** Opens the portal's scanner for the code at the gate, for going out and coming back. */
export const openGate = () => open("/gate/exit");

/** Opens the student's leaves on the portal, which has no page for a single one. */
export const openLeaves = () => open("/student/leaves");
