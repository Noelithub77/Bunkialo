import { Container } from "@/components/ui/container";
import { lazy, Suspense } from "react";

const FriendsScreen = lazy(() => import("@/screens/friends-screen"));

export default function FriendsRoute() {
  return (
    <Suspense fallback={<Container />}>
      <FriendsScreen />
    </Suspense>
  );
}
