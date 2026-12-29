import type { PopupNotice } from "@/types";

export type PopupQueueState = {
  seenPopupIds: string[];
  dismissedPopupIds: string[];
};

/** A notice that asks for something already done is left out everywhere. */
export const isNoticeListed = (popup: PopupNotice): boolean => popup.isNeeded?.() !== false;

/** Notices nobody has seen or removed yet, most important and newest first. */
export const getUnseenNotices = (popups: PopupNotice[], state: PopupQueueState): PopupNotice[] =>
  popups
    .filter(
      (popup) =>
        isNoticeListed(popup) &&
        !state.seenPopupIds.includes(popup.id) &&
        !state.dismissedPopupIds.includes(popup.id),
    )
    .sort(
      (a, b) =>
        Number(Boolean(b.isImportant)) - Number(Boolean(a.isImportant)) ||
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

/** Whether the bell shows its dot. */
export const hasUnreadNotices = (popups: PopupNotice[], state: PopupQueueState): boolean =>
  getUnseenNotices(popups, state).length > 0;

/** Everything that may open by itself, in the order it gets its turn. */
export const AUTO_POPUPS = ["attendance-login", "rewind", "install", "notice"] as const;
export type AutoPopup = (typeof AUTO_POPUPS)[number];

/** The first popup that is due. One that cannot tell gives its turn to the next. */
export async function pickAutoPopup(
  isDue: Record<AutoPopup, () => boolean | Promise<boolean>>,
): Promise<AutoPopup | null> {
  for (const popup of AUTO_POPUPS) {
    try {
      if (await isDue[popup]()) return popup;
    } catch {
      // For example Rewind while the portal is unreachable.
    }
  }
  return null;
}
