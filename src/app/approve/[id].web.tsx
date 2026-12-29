import { useLocalSearchParams } from "expo-router";
import { lazy, Suspense } from "react";

const ApprovalScreen = lazy(() =>
  import("@/components/assistant/approval-screen").then((mod) => ({ default: mod.ApprovalScreen })));

export default function ApproveRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Suspense fallback={null}><ApprovalScreen key={id} id={id} /></Suspense>;
}
