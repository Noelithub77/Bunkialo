import { useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import { useFacultyPhotoCacheStore } from "@/stores/faculty-photo-cache-store";

let running = false;
let complete = false;

const cachePhotos = async (): Promise<void> => {
  if (Platform.OS === "web" || running || complete) return;
  running = true;
  let allCached = true;
  try {
    const [
      { faculties },
      { hostelGroups },
      { cacheFacultyPhoto },
      { facultyPhotoQueue },
    ] = await Promise.all([
      import("@/data/faculty"),
      import("@/data/hostels"),
      import("@/services/faculty-photo-cache"),
      import("@/utils/faculty-photo-cache"),
    ]);
    for (const url of facultyPhotoQueue(faculties, hostelGroups)) {
      if (
        AppState.currentState !== "active" &&
        AppState.currentState !== null
      ) {
        allCached = false;
        break;
      }
      if (useFacultyPhotoCacheStore.getState().photos[url]) continue;
      const uri = await cacheFacultyPhoto(url);
      if (uri)
        useFacultyPhotoCacheStore.setState((state) => ({
          photos: { ...state.photos, [url]: uri },
        }));
      else allCached = false;
    }
    complete = allCached;
  } finally {
    running = false;
  }
};

export const useFacultyPhotoCaching = (): void => {
  useEffect(() => {
    if (Platform.OS === "web") return;
    // Never hold up startup or scrolling; download one image at a time.
    const start = () => {
      void cachePhotos();
    };
    const timer = setTimeout(start, 3500);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") start();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);
};

export const useFacultyPhoto = (url?: string | null): string | undefined => {
  const local = useFacultyPhotoCacheStore((state) =>
    url ? state.photos[url] : undefined,
  );
  const [checkedUrl, setCheckedUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!url || local || Platform.OS === "web") return;
    let active = true;
    void import("@/services/faculty-photo-cache")
      .then(({ getCachedFacultyPhoto }) => getCachedFacultyPhoto(url))
      .then((uri) => {
        if (!active) return;
        if (uri)
          useFacultyPhotoCacheStore.setState((state) => ({
            photos: { ...state.photos, [url]: uri },
          }));
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setCheckedUrl(url);
      });
    return () => {
      active = false;
    };
  }, [url, local]);
  if (Platform.OS === "web") return url ?? undefined;
  // Check persistent storage before allowing any remote image request.
  return local ?? (checkedUrl === url ? (url ?? undefined) : undefined);
};
