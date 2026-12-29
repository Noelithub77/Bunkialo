import { ConfirmModal } from "@/components/modals/confirm-modal";
import { useAutoPopupStore } from "@/stores/auto-popup-store";
import { usePwaInstallStore } from "@/stores/pwa-install-store";
import { useEffect } from "react";

/** Opens on its turn in the popup queue, or when asked for in Settings. */
export function PwaInstallPrompt(): React.JSX.Element | null {
  const canInstall = usePwaInstallStore((state) => state.canInstall);
  const isIos = usePwaInstallStore((state) => state.isIos);
  const isInstalled = usePwaInstallStore((state) => state.isInstalled);
  const isRequested = usePwaInstallStore((state) => state.isPromptRequested);
  const clearRequest = usePwaInstallStore((state) => state.clearPromptRequest);
  const initialize = usePwaInstallStore((state) => state.initialize);
  const install = usePwaInstallStore((state) => state.install);
  const hasTurn = useAutoPopupStore((state) => state.turn === "install");
  const endTurn = useAutoPopupStore((state) => state.close);

  useEffect(() => initialize(), [initialize]);

  if (isInstalled || (!canInstall && !isIos) || (!isRequested && !hasTurn)) return null;

  const isIosPrompt = isIos && !canInstall;
  const close = (): void => {
    if (isRequested) clearRequest();
    if (hasTurn) endTurn();
  };
  const handleConfirm = (): void => {
    close();
    if (!isIosPrompt) void install();
  };

  return (
    <ConfirmModal
      visible
      title={isIosPrompt ? "Add Bunkialo to Home Screen" : "Install Bunkialo"}
      message={
        isIosPrompt
          ? "Open the Share menu in Safari, then choose Add to Home Screen."
          : "Keep Bunkialo one tap away in its own app window."
      }
      confirmText={isIosPrompt ? "Got it" : "Install"}
      cancelText={isIosPrompt ? "Later" : "Not now"}
      icon="download-outline"
      onCancel={close}
      onConfirm={handleConfirm}
    />
  );
}
