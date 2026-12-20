import SQLiteStorage from "expo-sqlite/kv-store";
import { StateStorage } from "zustand/middleware";

// Zustand adapter backed by Expo SQLite.
// Reads hydrate synchronously on native when available so startup renders cached state on frame 0;
// writes stay async so disk I/O never blocks UI frames.
export const zustandStorage: StateStorage = {
  getItem: (name) => {
    if (typeof SQLiteStorage.getItemSync === "function") {
      try {
        return SQLiteStorage.getItemSync(name) ?? null;
      } catch {
        // Fall through to async read if sync DB access fails.
      }
    }
    return SQLiteStorage.getItem(name).then((value) => value ?? null);
  },
  setItem: async (name, value) => {
    await SQLiteStorage.setItem(name, value);
  },
  removeItem: async (name) => {
    await SQLiteStorage.removeItem(name);
  },
};
