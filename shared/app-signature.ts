/** How the Android app shows who it is: it signs each request with the LMS password, which never leaves the phone. */
export const APP_SCHEME = "Bunkialo";
/** A signature is refused after this long. */
export const SIGNATURE_MS = 5 * 60 * 1000;

export const signedText = (method: string, path: string, roll: string, at: number): string =>
  ["bunkialo-app", method, path, roll, at].join("\n");
