import { Redirect } from "expo-router";

// Assistants ask for approval on the website.
export default function ApproveRoute() {
  return <Redirect href="/(tabs)" />;
}
