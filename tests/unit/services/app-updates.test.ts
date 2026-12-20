import * as Updates from "expo-updates";
import { beforeEach, expect, test, vi } from "vitest";
import { applyAppUpdate, checkForAppUpdate } from "@/services/app-updates";

vi.mock("expo-updates", () => ({
  checkForUpdateAsync: vi.fn(),
  fetchUpdateAsync: vi.fn(),
  reloadAsync: vi.fn(),
}));

beforeEach(() => vi.resetAllMocks());

test("overlapping checks share one request and a failed check can be retried", async () => {
  const check = vi.mocked(Updates.checkForUpdateAsync);
  check.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({
    isAvailable: false, isRollBackToEmbedded: true, manifest: undefined, reason: undefined,
  });
  const first = checkForAppUpdate();
  const second = checkForAppUpdate();
  expect(await Promise.allSettled([first, second])).toMatchObject([
    { status: "rejected" }, { status: "rejected" },
  ]);
  expect(check).toHaveBeenCalledTimes(1);
  await expect(checkForAppUpdate()).resolves.toMatchObject({ isRollBackToEmbedded: true });
});

test("a pending update can restart while offline without checking or downloading again", async () => {
  await applyAppUpdate(true);
  expect(Updates.reloadAsync).toHaveBeenCalledTimes(1);
  expect(Updates.checkForUpdateAsync).not.toHaveBeenCalled();
  expect(Updates.fetchUpdateAsync).not.toHaveBeenCalled();
});

test("an empty fetch does not restart the app", async () => {
  vi.mocked(Updates.fetchUpdateAsync).mockResolvedValue({
    isNew: false, isRollBackToEmbedded: false, manifest: undefined,
  });
  expect(await applyAppUpdate(false)).toBe(false);
  expect(Updates.reloadAsync).not.toHaveBeenCalled();
});

test("a rollback still requires restarting even when isNew is false", async () => {
  vi.mocked(Updates.fetchUpdateAsync).mockResolvedValue({
    isNew: false, isRollBackToEmbedded: true, manifest: undefined,
  });
  await applyAppUpdate(false);
  expect(Updates.reloadAsync).toHaveBeenCalledTimes(1);
});
