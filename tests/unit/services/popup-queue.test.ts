import { expect, test } from "vitest";
import {
  type AutoPopup,
  getUnseenNotices,
  hasUnreadNotices,
  isNoticeListed,
  pickAutoPopup,
} from "@/services/popup-queue";
import type { PopupNotice } from "@/types";

const notice = (id: string, extra: Partial<PopupNotice> = {}): PopupNotice => ({
  id,
  title: id,
  description: id,
  timestamp: "2026-10-01T00:00:00Z",
  ...extra,
});
const nothingSeen = { seenPopupIds: [], dismissedPopupIds: [] };
const due = (...popups: AutoPopup[]) => ({
  "attendance-login": () => popups.includes("attendance-login"),
  rewind: () => popups.includes("rewind"),
  install: () => popups.includes("install"),
  notice: () => popups.includes("notice"),
});

test("important notices come first, then the newest, and a seen or removed one never returns", () => {
  const popups = [
    notice("old"),
    notice("removed"),
    notice("seen", { isImportant: true }),
    notice("new", { timestamp: "2026-10-20T00:00:00Z" }),
    notice("important", { isImportant: true }),
  ];
  expect(getUnseenNotices(popups, { seenPopupIds: ["seen"], dismissedPopupIds: ["removed"] }).map(({ id }) => id))
    .toEqual(["important", "new", "old"]);
});

test("a notice asking for something already done stays out of the popup, inbox and bell", () => {
  const done = notice("switch", { isNeeded: () => false });
  expect(getUnseenNotices([done], nothingSeen)).toEqual([]);
  expect(isNoticeListed(done)).toBe(false);
  expect(hasUnreadNotices([done], nothingSeen)).toBe(false);
});

test("the missing attendance login goes before every other popup", async () => {
  expect(await pickAutoPopup(due("notice", "install", "rewind", "attendance-login"))).toBe("attendance-login");
  expect(await pickAutoPopup(due("notice", "rewind"))).toBe("rewind");
  expect(await pickAutoPopup(due())).toBeNull();
});

test("a popup that cannot tell whether it is due gives its turn to the next", async () => {
  const offline = { ...due("notice"), rewind: () => Promise.reject(new Error("portal unreachable")) };
  expect(await pickAutoPopup(offline)).toBe("notice");
});
