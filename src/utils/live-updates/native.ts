import { requireOptionalNativeModule } from "expo";

/** Missing on the web and in builds older than the one that added it. */
export default requireOptionalNativeModule<{
  /** Replaces the saved cards (a JSON list of LiveCard) and shows what is due now. */
  setPlan(cards: string): Promise<void>;
  clear(): Promise<void>;
  /** False only when this phone has a separate live update switch and it is off. */
  isPromotionAllowed(): boolean;
  openPromotionSettings(): void;
  /** Saves a bundled image as a file, whole or as the round plate [x, y, radius]. False when it cannot be read. */
  savePhoto(source: string, target: string, plate: number[] | null): Promise<boolean>;
}>("LiveUpdates");
