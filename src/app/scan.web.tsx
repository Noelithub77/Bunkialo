import { Redirect } from "expo-router";

/** Google's scanner is Android only. */
export default function ScanWebRedirect() {
  return <Redirect href="/(tabs)" />;
}
