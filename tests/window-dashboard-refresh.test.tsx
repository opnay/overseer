import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useDashboard } from "../src/client/app/runtime/use-dashboard.ts";
import { useWindowDashboardRefresh } from "../src/client/app/runtime/use-window-dashboard-refresh.ts";
import type { DashboardSnapshot } from "../src/shared/contracts.ts";

const nativeWindow = vi.hoisted(() => ({
  isTauri: vi.fn(() => false),
  isVisible: vi.fn(async () => true),
  isMinimized: vi.fn(async () => false),
}));

vi.mock("@tauri-apps/api/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tauri-apps/api/core")>()),
  isTauri: nativeWindow.isTauri,
}));
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => nativeWindow }));

afterEach(() => {
  vi.useRealTimers();
  nativeWindow.isTauri.mockReset();
  nativeWindow.isVisible.mockReset();
  nativeWindow.isMinimized.mockReset();
});

it("checks a visible native window at 30 seconds and skips hidden and minimized states", async () => {
  vi.useFakeTimers();
  nativeWindow.isTauri.mockReturnValue(true);
  const refresh = vi.fn(async () => {});
  const { unmount } = renderHook(() => useWindowDashboardRefresh(true, refresh));

  await act(() => vi.advanceTimersByTimeAsync(29_999));
  expect(refresh).not.toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(refresh).toHaveBeenCalledTimes(1);

  nativeWindow.isVisible.mockResolvedValueOnce(false);
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  nativeWindow.isMinimized.mockResolvedValueOnce(true);
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(refresh).toHaveBeenCalledTimes(1);

  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(refresh).toHaveBeenCalledTimes(2);
  unmount();
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(refresh).toHaveBeenCalledTimes(2);
});

it("skips a hidden browser tab and waits for an existing dashboard request", async () => {
  vi.useFakeTimers();
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  const dashboard: DashboardSnapshot = {
    composeProjects: [],
    containers: [],
    images: [],
    networks: [],
    volumes: [],
    runtime: { phase: "running", instance: "overseer", message: "Lima" },
  };
  const response = () => new Response(JSON.stringify(dashboard));
  let resolveInitialRead!: (value: Response) => void;
  const initialRead = new Promise<Response>((resolve) => {
    resolveInitialRead = resolve;
  });
  const fetchMock = vi.fn<typeof fetch>(async () => response()).mockReturnValueOnce(initialRead);
  vi.stubGlobal("fetch", fetchMock);
  const { result } = renderHook(() => {
    const state = useDashboard(async () => {});
    useWindowDashboardRefresh(true, state.refreshAutomatically);
    return state;
  });

  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(fetchMock).toHaveBeenCalledTimes(1);
  visibility.mockReturnValue("visible");
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(fetchMock).toHaveBeenCalledTimes(1);

  await act(async () => resolveInitialRead(response()));
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(fetchMock.mock.lastCall?.[0]).toBe("/api/dashboard");
  expect(result.current.dashboard).toEqual(dashboard);
});
