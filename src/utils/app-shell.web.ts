/** Tells the service worker whether `/` is the app or the landing page, so opening the app needs no request to our server. */
export const rememberSignedIn = async (signedIn: boolean): Promise<void> => {
  if (!("caches" in globalThis)) return;
  const cache = await caches.open("bunkialo-state");
  await (signedIn ? cache.put("/signed-in", new Response("yes")) : cache.delete("/signed-in"));
};
