import * as Updates from "expo-updates";

let inFlight: Promise<Updates.UpdateCheckResult> | undefined;

export function checkForAppUpdate() {
  inFlight ??= Updates.checkForUpdateAsync().finally(() => {
    inFlight = undefined;
  });
  return inFlight;
}

export function updateMessage(manifest?: Partial<Updates.Manifest> | null) {
  const metadata = manifest && "metadata" in manifest ? manifest.metadata : undefined;
  return metadata && "message" in metadata && typeof metadata.message === "string" ? metadata.message : undefined;
}

export async function applyAppUpdate(pending: boolean) {
  if (!pending) {
    const result = await Updates.fetchUpdateAsync();
    if (!result.isNew && !result.isRollBackToEmbedded) return false;
  }
  await Updates.reloadAsync();
  return true;
}
