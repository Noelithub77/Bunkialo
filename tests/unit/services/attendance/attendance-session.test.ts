import { AxiosError, type AxiosResponse } from "axios";
import { beforeEach, expect, test, vi } from "vitest";

const saved = { email: "student@iiitkottayam.ac.in", password: "secret" };
const { post, clearCredentials, getCredentials } = vi.hoisted(() => ({
  post: vi.fn<(url: string) => Promise<{ data: unknown }>>(),
  clearCredentials: vi.fn(async () => {}),
  getCredentials: vi.fn(),
}));

vi.mock("axios", async (original) => {
  const actual = await original<typeof import("axios")>();
  return { ...actual, default: { ...actual.default, create: () => ({ post }) } };
});
vi.mock("axios-jwt", () => ({
  applyAuthTokenInterceptor: vi.fn(),
  clearAuthTokens: vi.fn(),
  setAuthTokens: vi.fn(),
}));
vi.mock("@/services/auth/secure-auth-storage", () => ({
  clearAttendanceCredentials: clearCredentials,
  getAttendanceCredentials: getCredentials,
  saveAttendanceCredentials: vi.fn(),
  secureTokenStorage: {},
}));

const { refreshAttendanceTokens } = await import("@/services/auth/attendance-auth");

const httpError = (status: number) =>
  new AxiosError("refused", undefined, undefined, undefined, { status } as AxiosResponse);
const portal = (login: () => { data: unknown }) =>
  post.mockImplementation(async (url) => {
    if (url === "/api/auth/refresh") throw httpError(401);
    return login();
  });

beforeEach(() => {
  vi.clearAllMocks();
  getCredentials.mockResolvedValue(saved);
});

test("a dropped connection during re-login keeps the saved login and is not reported as a refusal", async () => {
  const dropped = new AxiosError("Network Error", "ERR_NETWORK");
  portal(() => { throw dropped; });
  await expect(refreshAttendanceTokens("expired")).rejects.toBe(dropped);
  expect(clearCredentials).not.toHaveBeenCalled();
});

test("a changed password forgets the saved login", async () => {
  portal(() => { throw httpError(401); });
  await expect(refreshAttendanceTokens("expired")).rejects.toThrow();
  expect(clearCredentials).toHaveBeenCalledOnce();
});

test("a verification request forgets the saved login, so syncs stop sending codes", async () => {
  portal(() => ({ data: { needsEmailOtp: true, intermediate: "x" } }));
  await expect(refreshAttendanceTokens("expired")).rejects.toThrow();
  expect(clearCredentials).toHaveBeenCalledOnce();
});

test("missing tokens recover through the saved login", async () => {
  portal(() => ({ data: { access: "a", refresh: "r" } }));
  await expect(refreshAttendanceTokens(undefined)).resolves.toEqual({
    accessToken: "a",
    refreshToken: "r",
  });
});
