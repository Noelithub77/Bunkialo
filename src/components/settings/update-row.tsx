import { haptic } from "@/utils/haptics";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import { Toast } from "@/components/shared/ui/molecules/toast";
import type { Colors } from "@/constants/theme";
import { applyAppUpdate, checkForAppUpdate, updateMessage } from "@/services/app-updates";
import * as Updates from "expo-updates";
import { useState } from "react";
import { RowDivider, SettingRow } from "./setting-row";

type UpdatePrompt = { rollback: boolean; message?: string };

export function UpdateRow({ theme }: { theme: typeof Colors.light }) {
  const state = Updates.useUpdates();
  const [prompt, setPrompt] = useState<UpdatePrompt | null>(null);
  const [action, setAction] = useState<"check" | "apply" | null>(null);
  if (__DEV__ || !Updates.isEnabled) return null;

  const pending = state.isUpdatePending;
  const downloading = state.isDownloading || (action === "apply" && !pending);
  const checking = state.isChecking || state.isStartupProcedureRunning || action === "check";
  const restarting = state.isRestarting || (action === "apply" && pending);
  const busy = downloading || checking || restarting;
  const label = restarting ? "Restarting…"
    : downloading ? "Downloading…"
    : checking ? "Checking…"
    : pending ? "Restart to update"
    : state.isUpdateAvailable ? "Update available"
    : "Check for updates";

  async function check() {
    if (busy) return;
    if (pending || state.isUpdateAvailable) {
      const update = pending ? state.downloadedUpdate : state.availableUpdate;
      setPrompt({ rollback: update?.type === Updates.UpdateInfoType.ROLLBACK, message: updateMessage(update?.manifest) });
      return;
    }

    setAction("check");
    try {
      const result = await checkForAppUpdate();
      if (result.isAvailable || result.isRollBackToEmbedded) {
        setPrompt({ rollback: result.isRollBackToEmbedded, message: updateMessage(result.manifest) });
      } else {
        Toast.show("No updates available");
      }
    } catch {
      haptic("error");
      Toast.show("Could not check for updates. Try again.", { type: "error" });
    } finally {
      setAction(null);
    }
  }

  async function apply() {
    if (busy) return;
    setPrompt(null);
    setAction("apply");
    haptic("action");
    try {
      if (!await applyAppUpdate(pending)) Toast.show("No update available to install");
    } catch {
      haptic("error");
      Toast.show("Could not apply the update. Try again.", { type: "error" });
    } finally {
      setAction(null);
    }
  }

  return (
    <>
      <RowDivider theme={theme} />
      <SettingRow
        icon={pending ? "refresh-outline" : "cloud-download-outline"}
        label={label}
        value={downloading && state.downloadProgress !== undefined
          ? `${Math.round(state.downloadProgress * 100)}%` : undefined}
        loading={busy}
        onPress={check}
        theme={theme}
      />
      <ConfirmModal
        visible={prompt !== null}
        title={prompt?.rollback ? "Restore built-in version?" : pending ? "Restart to update?" : "Update available"}
        message={prompt?.rollback ? "Bunkialo will restart with the version included in the app."
          : prompt?.message || (pending ? "The update is ready. Restart Bunkialo to use it."
            : "Bunkialo will download the update and restart.")}
        confirmText={pending || prompt?.rollback ? "Restart" : "Update"}
        icon={pending ? "refresh-outline" : "cloud-download-outline"}
        onCancel={() => setPrompt(null)}
        onConfirm={apply}
      />
    </>
  );
}
