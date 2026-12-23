import { Toast } from "@/components/shared/ui/molecules/toast";
import { Linking } from "react-native";

const GATE_PAGE = "https://attendance.iiitkottayam.ac.in/gate/exit";

/** Opens the portal's scanner for the code at the gate, for going out and coming back. */
export const openGate = () => {
  Linking.openURL(GATE_PAGE).catch(() => Toast.show("Could not open the gate page", { type: "error" }));
};
