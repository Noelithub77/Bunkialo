export const toBase64 = (bytes: Uint8Array): string => {
  let binary = "";
  // In pieces, as a call takes a limited number of arguments.
  for (let at = 0; at < bytes.length; at += 32_768) binary += String.fromCharCode(...bytes.subarray(at, at + 32_768));
  return btoa(binary);
};

export const fromBase64 = (value: string): ArrayBuffer => Uint8Array.from(atob(value), (char) => char.charCodeAt(0)).buffer;
