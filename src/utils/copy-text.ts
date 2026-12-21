import { setStringAsync } from "expo-clipboard";
import { haptic } from "./haptics";

export async function copyText(text: string): Promise<boolean> {
  const copied = await setStringAsync(text).catch(() => false);
  haptic(copied ? "success" : "error");
  return copied;
}
