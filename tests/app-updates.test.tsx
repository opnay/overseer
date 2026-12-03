import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  AppUpdateCheck,
  AppUpdateProgress,
} from "../src/client/pages/settings/api/app-updates.ts";
import { AppUpdateSettings } from "../src/client/pages/settings/ui/app-update-settings.tsx";

const native = vi.hoisted(() => ({
  isTauri: vi.fn<() => boolean>(),
  readAppVersion: vi.fn<() => Promise<string>>(),
  checkAppUpdate: vi.fn<() => Promise<AppUpdateCheck>>(),
  installAppUpdate: vi.fn<(onProgress: (value: AppUpdateProgress) => void) => Promise<void>>(),
}));

vi.mock("@tauri-apps/api/app", () => ({ getVersion: native.readAppVersion }));
vi.mock("@tauri-apps/api/core", () => ({
  isTauri: native.isTauri,
  Channel: class {},
  invoke(
    command: string,
    args?: { onProgress: { onmessage: (progress: AppUpdateProgress) => void } },
  ) {
    if (command === "check_app_update") return native.checkAppUpdate();
    if (command === "install_app_update" && args) {
      return native.installAppUpdate(args.onProgress.onmessage);
    }
    throw new Error(`Unexpected native command: ${command}`);
  },
}));

beforeEach(() => {
  vi.resetAllMocks();
  native.isTauri.mockReturnValue(true);
  native.readAppVersion.mockResolvedValue("0.0.1");
  native.checkAppUpdate.mockResolvedValue({
    currentVersion: "0.0.1",
    version: "0.0.2",
    notes: "## 수정 내용\n- 버그 수정",
  });
});

describe("업데이트 관리", () => {
  it("진입 시 릴리즈를 자동으로 조회하고 최신 상태를 표시합니다", async () => {
    let finishCheck!: (result: AppUpdateCheck) => void;
    native.checkAppUpdate.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishCheck = resolve;
        }),
    );
    render(<AppUpdateSettings />);
    const currentVersion = await screen.findByText("현재 0.0.1");
    const title = screen.getByRole("heading", { name: "업데이트 관리" });
    expect(title.nextElementSibling).toBe(currentVersion);
    expect(native.checkAppUpdate).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "업데이트 확인 중…" })).toBeDisabled();
    await act(async () => finishCheck({ currentVersion: "0.0.1", version: null, notes: null }));
    expect(await screen.findByText("최신 버전입니다.")).toBeInTheDocument();
    expect(title.nextElementSibling).toBe(currentVersion);
    expect(screen.queryByRole("button", { name: "업데이트 설치" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "자세히" })).not.toBeInTheDocument();
  });

  it("재진입 중 진행 중인 조회를 공유하고 완료 후에는 다시 조회합니다", async () => {
    let finishCheck!: (result: AppUpdateCheck) => void;
    native.checkAppUpdate.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishCheck = resolve;
        }),
    );
    const first = render(
      <StrictMode>
        <AppUpdateSettings />
      </StrictMode>,
    );
    expect(native.checkAppUpdate).toHaveBeenCalledTimes(1);
    first.unmount();

    const second = render(<AppUpdateSettings />);
    expect(native.checkAppUpdate).toHaveBeenCalledTimes(1);
    await act(async () => finishCheck({ currentVersion: "0.0.1", version: null, notes: null }));
    expect(await screen.findByText("최신 버전입니다.")).toBeInTheDocument();
    second.unmount();

    render(<AppUpdateSettings />);
    expect(await screen.findByText("업데이트 가능 0.0.2")).toBeInTheDocument();
    expect(native.checkAppUpdate).toHaveBeenCalledTimes(2);
  });

  it("해당 릴리즈를 연결하고 설치 진행률과 재시작 상태를 표시합니다", async () => {
    let progress: ((value: AppUpdateProgress) => void) | undefined;
    let finish: (() => void) | undefined;
    native.installAppUpdate.mockImplementation((callback) => {
      progress = callback;
      return new Promise<void>((resolve) => {
        finish = resolve;
      });
    });
    render(<AppUpdateSettings />);
    const updateVersion = await screen.findByText("업데이트 가능 0.0.2");
    const details = screen.getByRole("link", { name: "자세히" });
    const currentVersion = screen.getByText("현재 0.0.1");
    const title = screen.getByRole("heading", { name: "업데이트 관리" });
    const description = updateVersion.closest("[data-city-item-description]");
    expect(description).toContainElement(details);
    expect(description).not.toContainElement(currentVersion);
    expect(title.nextElementSibling).toBe(currentVersion);
    expect(currentVersion).toHaveClass("city-text-caption", "text-city-muted-foreground");
    expect(details).toHaveAttribute(
      "href",
      "https://github.com/opnay/overseer/releases/tag/v0.0.2",
    );
    expect(details).toHaveAttribute("target", "_blank");
    expect(details.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByText(/수정 내용/)).not.toBeInTheDocument();
    expect(native.installAppUpdate).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "업데이트 설치" }));
    expect(screen.getByRole("button", { name: "업데이트 확인" })).toBeDisabled();
    act(() => progress?.({ state: "downloading", downloaded: 50, total: 100 }));
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
    act(() => progress?.({ state: "installing" }));
    expect(screen.getByText("업데이트 서명을 확인하고 설치하고 있습니다.")).toBeInTheDocument();
    await act(async () => {
      progress?.({ state: "restarting" });
      finish?.();
    });
    expect(screen.getByText("설치를 마쳤습니다. 앱을 다시 시작하고 있습니다.")).toBeInTheDocument();
  });

  it("조회와 설치 실패를 표시하고 다시 시도할 수 있습니다", async () => {
    native.checkAppUpdate.mockRejectedValueOnce(new Error("네트워크 오류"));
    native.installAppUpdate.mockRejectedValueOnce(new Error("서명 불일치"));
    render(<AppUpdateSettings />);
    expect(await screen.findByText("네트워크 오류")).toBeInTheDocument();
    const checkError = screen.getByText("네트워크 오류");
    const checkAlert = screen.getByRole("alert");
    const updateItem = screen.getByRole("region", { name: "업데이트 관리" });
    const checkButton = screen.getByRole("button", { name: "업데이트 확인" });
    expect(updateItem.nextElementSibling).toBe(checkAlert);
    expect(updateItem).not.toContainElement(checkAlert);
    expect(checkButton).toHaveAttribute("aria-describedby", checkError.id);
    expect(checkButton).toHaveAttribute("data-action-error");

    await userEvent.click(screen.getByRole("button", { name: "업데이트 확인" }));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    await userEvent.click(await screen.findByRole("button", { name: "업데이트 설치" }));
    expect(await screen.findByText("서명 불일치")).toBeInTheDocument();
    const installError = screen.getByText("서명 불일치");
    const installAlert = screen.getByRole("alert");
    const installButton = screen.getByRole("button", { name: "업데이트 설치" });
    expect(updateItem.nextElementSibling).toBe(installAlert);
    expect(installButton).toHaveAttribute("aria-describedby", installError.id);
    expect(installButton).toHaveAttribute("data-action-error");
    expect(checkButton).not.toHaveAttribute("aria-describedby");
    expect(checkButton).not.toHaveAttribute("data-action-error");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "업데이트 설치" })).toBeEnabled(),
    );
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("로컬 버전을 따로 읽지 못해도 업데이트 확인 결과의 현재 버전을 표시합니다", async () => {
    native.readAppVersion.mockRejectedValueOnce(new Error("버전을 읽지 못했습니다."));
    render(<AppUpdateSettings />);
    expect(await screen.findByText("현재 0.0.1")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("웹에서는 데스크톱 전용 안내를 제공하며 native API를 호출하지 않습니다", () => {
    native.isTauri.mockReturnValue(false);
    render(<AppUpdateSettings />);
    expect(screen.getByRole("button", { name: "업데이트 확인" })).toBeDisabled();
    expect(screen.queryByRole("link", { name: "자세히" })).not.toBeInTheDocument();
    expect(screen.queryByText(/^현재 /)).not.toBeInTheDocument();
    expect(native.readAppVersion).not.toHaveBeenCalled();
    expect(native.checkAppUpdate).not.toHaveBeenCalled();
  });
});
