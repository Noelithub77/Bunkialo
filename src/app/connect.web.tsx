import { lazy, Suspense } from "react";

const ConnectScreen = lazy(() =>
  import("@/components/assistant/connect-screen").then((mod) => ({ default: mod.ConnectScreen })));

export default function ConnectRoute() {
  return <Suspense fallback={null}><ConnectScreen /></Suspense>;
}
