import { requireOptionalNativeModule } from "expo";

/** Missing on the web and in builds older than the one that added it. */
export default requireOptionalNativeModule<{
  /** Opens Google's scanner. Gives page pictures, or nothing when the student closed it. */
  scan(pageLimit: number): Promise<string[]>;
}>("DocumentScanner");
