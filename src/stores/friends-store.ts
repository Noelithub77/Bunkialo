import type { Busy, SharedTimetable } from "@/utils/free-together";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "./storage";

export interface Friend {
  name: string;
  term: string;
  busy: Busy[];
}

interface FriendsState {
  friends: Friend[];
  /** Adds a friend, or updates the one with the same name. */
  save: (friend: SharedTimetable) => void;
  remove: (name: string) => void;
}

export const useFriendsStore = create<FriendsState>()(
  persist(
    (set) => ({
      friends: [],
      save: (friend) => set(({ friends }) => ({
        friends: friends.some(({ name }) => name === friend.name)
          ? friends.map((saved) => (saved.name === friend.name ? friend : saved))
          : [...friends, friend],
      })),
      remove: (name) => set(({ friends }) => ({ friends: friends.filter((friend) => friend.name !== name) })),
    }),
    { name: "friends-v1", storage: createJSONStorage(() => zustandStorage) },
  ),
);
