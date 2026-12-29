const READ_MS = 25_000;
// Uploading a large submission takes longer than reading a page.
const SEND_MS = 60_000;

/** A fetch that gives up when a college portal hangs. Once the answer starts, its body may take as long as it needs. */
export async function fetchInTime(input: URL, init: RequestInit = {}): Promise<Response> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), init.body ? SEND_MS : READ_MS);
  try {
    return await fetch(input, { ...init, signal: abort.signal });
  } catch (error) {
    if (abort.signal.aborted) throw new Error("The college portal took too long to answer. Try again in a minute.", { cause: error });
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
