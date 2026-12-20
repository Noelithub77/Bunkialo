import { documentDirectory, getContentUriAsync, writeAsStringAsync } from "expo-file-system/legacy";
import { startActivityAsync } from "expo-intent-launcher";
import { isAvailableAsync, shareAsync } from "expo-sharing";

export async function exportFile(content: string, fileName: string, mimeType: string) {
  if (!documentDirectory) throw new Error("File storage is unavailable.");
  const path = documentDirectory + fileName;
  await writeAsStringAsync(path, content);

  if (mimeType === "text/calendar") {
    const data = await getContentUriAsync(path);
    await startActivityAsync("android.intent.action.VIEW", {
      data,
      type: mimeType,
      flags: 1, // Grant the calendar app read access.
    });
    return;
  }

  if (!(await isAvailableAsync())) throw new Error("Sharing is unavailable on this device.");
  await shareAsync(path, { mimeType, dialogTitle: "Export bunk data" });
}
