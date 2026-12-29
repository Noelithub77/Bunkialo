import { POPUP_NOTICES } from "@/data/popups";
import { getAttendanceCredentials } from "@/services/auth/secure-auth-storage";
import { getUnseenNotices, pickAutoPopup } from "@/services/popup-queue";
import { prepareRewindOpening } from "@/services/rewind-opening";
import { useAutoPopupStore } from "@/stores/auto-popup-store";
import { usePopupStore } from "@/stores/popup-store";
import { canOfferInstall, usePwaInstallStore } from "@/stores/pwa-install-store";
import { router } from "expo-router";
import { useEffect } from "react";

const isUnseen = (id: string) => !usePopupStore.getState().seenPopupIds.includes(id);

const pickNext = async () => {
  await Promise.all([usePopupStore, usePwaInstallStore].map(({ persist }) =>
    (persist.hasHydrated() ? undefined : persist.rehydrate())));
  return pickAutoPopup({
    // Unreadable storage means the attendance account still needs setup.
    "attendance-login": async () =>
      isUnseen("attendance-login") && (await getAttendanceCredentials().catch(() => null)) === null,
    rewind: () => prepareRewindOpening(new Date()),
    install: async () => process.env.EXPO_OS === "web" && isUnseen("install") && (await canOfferInstall()),
    notice: () => getUnseenNotices(POPUP_NOTICES, usePopupStore.getState()).length > 0,
  });
};

/** Opens the one popup whose turn it is, once nothing covers the dashboard. */
export function useAutoPopups(isClear: boolean) {
  const isDecided = useAutoPopupStore((state) => state.isDecided);
  useEffect(() => {
    if (!isClear || isDecided) return;
    let active = true;
    void pickNext().then((popup) => {
      // Something covered the dashboard meanwhile, so decide again once it is gone.
      if (!active) return;
      useAutoPopupStore.getState().decide(popup);
      if (popup === "rewind") router.push("/rewind");
      // Each notice marks itself, and Rewind keeps its own record.
      else if (popup === "attendance-login" || popup === "install") usePopupStore.getState().markAsSeen(popup);
    });
    return () => { active = false; };
  }, [isDecided, isClear]);
}
