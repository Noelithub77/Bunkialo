import { Container } from "@/components/ui/container";
import { lazy, Suspense } from "react";

const RewindScreen = lazy(() => import("@/screens/rewind-screen"));

export default function RewindRoute() {
  return (
    <Suspense fallback={<Container />}>
      <RewindScreen />
    </Suspense>
  );
}
