import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useResidenceMobileView } from "./useResidenceMobileView";

const mocks = vi.hoisted(() => ({ user: { id: "account-a" } as { id: string } | null, read: vi.fn(), write: vi.fn() }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: mocks.user, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({
  select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: mocks.read }) }) }), upsert: mocks.write,
}) } }));
afterEach(() => { cleanup(); vi.resetAllMocks(); mocks.user = { id: "account-a" }; localStorage.clear(); });

it("restores the account choice on a second device without browser storage", async () => {
  let saved: string | null = null;
  mocks.read.mockImplementation(async () => ({ data: saved ? { mobile_view: saved } : null, error: null }));
  mocks.write.mockImplementation(async (row: { mobile_view: string }) => { saved = row.mobile_view; return { error: null }; });
  const first = renderHook(() => useResidenceMobileView("locator-a", "collection"));
  await waitFor(() => expect(mocks.read).toHaveBeenCalledTimes(1));
  act(() => first.result.current.selectMobileView("keyplan"));
  await waitFor(() => expect(saved).toBe("keyplan"));
  first.unmount(); localStorage.clear();
  const second = renderHook(() => useResidenceMobileView("locator-b", "collection"));
  await waitFor(() => expect(second.result.current.mobileView).toBe("keyplan"));
  expect(mocks.write).toHaveBeenCalledWith(expect.objectContaining({ user_id: "account-a", package_id: "collection", mobile_view: "keyplan" }));
});

it("does not transfer a cached preference between accounts", async () => {
  localStorage.setItem("ma-residence-account-mobile-view-v1:account-a:collection", "keyplan");
  mocks.user = { id: "account-b" };
  mocks.read.mockResolvedValue({ data: null, error: null });
  const hook = renderHook(() => useResidenceMobileView("locator", "collection"));
  await waitFor(() => expect(mocks.read).toHaveBeenCalled());
  expect(hook.result.current.mobileView).toBe("room");
  expect(mocks.write).not.toHaveBeenCalled();
});

it("ignores a late account read after an explicit selection", async () => {
  let finish: ((value: unknown) => void) | undefined;
  mocks.read.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  mocks.write.mockResolvedValue({ error: null });
  const hook = renderHook(() => useResidenceMobileView("locator", "collection"));
  act(() => hook.result.current.selectMobileView("keyplan"));
  await act(async () => { finish?.({ data: { mobile_view: "room" }, error: null }); });
  expect(hook.result.current.mobileView).toBe("keyplan");
});

it("serializes rapid selections so the last choice is saved last", async () => {
  let finish: ((value: unknown) => void) | undefined;
  mocks.read.mockResolvedValue({ data: null, error: null });
  mocks.write.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; })).mockResolvedValue({ error: null });
  const hook = renderHook(() => useResidenceMobileView("locator", "collection"));
  await waitFor(() => expect(mocks.read).toHaveBeenCalled());
  act(() => { hook.result.current.selectMobileView("keyplan"); hook.result.current.selectMobileView("room"); });
  expect(mocks.write).toHaveBeenCalledTimes(1);
  await act(async () => { finish?.({ error: null }); });
  expect(mocks.write).toHaveBeenLastCalledWith(expect.objectContaining({ mobile_view: "room" }));
});

it("automatic room reveals do not overwrite the saved preference", async () => {
  mocks.read.mockResolvedValue({ data: { mobile_view: "keyplan" }, error: null });
  const hook = renderHook(() => useResidenceMobileView("locator", "collection"));
  await waitFor(() => expect(hook.result.current.mobileView).toBe("keyplan"));
  act(() => hook.result.current.revealRoom());
  expect(hook.result.current.mobileView).toBe("room");
  expect(mocks.write).not.toHaveBeenCalled();
});

it("retries a failed save when connectivity returns", async () => {
  mocks.read.mockResolvedValue({ data: null, error: null });
  mocks.write.mockResolvedValueOnce({ error: { message: "offline" } }).mockResolvedValue({ error: null });
  const hook = renderHook(() => useResidenceMobileView("locator", "collection"));
  await waitFor(() => expect(mocks.read).toHaveBeenCalled());
  act(() => hook.result.current.selectMobileView("keyplan"));
  await waitFor(() => expect(mocks.write).toHaveBeenCalledTimes(1));
  act(() => window.dispatchEvent(new Event("online")));
  await waitFor(() => expect(mocks.write).toHaveBeenCalledTimes(2));
});

it("signed-out choices remain local and never call account storage", () => {
  mocks.user = null;
  const hook = renderHook(() => useResidenceMobileView("locator", "collection"));
  act(() => hook.result.current.selectMobileView("keyplan"));
  expect(localStorage.getItem("ma-residence-mobile-view-v1:locator:collection")).toBe("keyplan");
  expect(mocks.read).not.toHaveBeenCalled(); expect(mocks.write).not.toHaveBeenCalled();
});