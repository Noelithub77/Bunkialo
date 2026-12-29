import { getConnections } from "@/services/assistant-connections";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import type { AssistantConnection } from "../../../shared/assistant";

/** Cloudflare can take a minute to list a new connection. */
const LATE_MS = 60_000;

/** Who is connected, checked again when the student comes back from adding one. Null while asking. */
export function useAssistantConnections() {
  const [connections, setConnections] = useState<AssistantConnection[] | null>(null);

  useEffect(() => {
    let active = true;
    let late: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      getConnections()
        .then((found) => { if (active) setConnections(found); })
        // Offline, the last answer stays. Without one, the rows offer to add.
        .catch(() => { if (active) setConnections((current) => current ?? []); });
    };
    check();
    const resumed = AppState.addEventListener("change", (state) => {
      clearTimeout(late);
      if (state !== "active") return;
      check();
      late = setTimeout(check, LATE_MS);
    });
    return () => {
      active = false;
      clearTimeout(late);
      resumed.remove();
    };
  }, []);

  const forget = useCallback((ids: string[]) => {
    setConnections((current) => current?.filter(({ id }) => !ids.includes(id)) ?? null);
  }, []);
  return { connections, forget };
}
