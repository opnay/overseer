import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect } from "react";

async function isWindowVisible() {
  if (!isTauri()) return document.visibilityState === "visible";

  const window = getCurrentWindow();
  const [visible, minimized] = await Promise.all([window.isVisible(), window.isMinimized()]);
  return visible && !minimized;
}

export function useWindowDashboardRefresh(enabled: boolean, refresh: () => Promise<void>) {
  useEffect(() => {
    if (!enabled) return;

    let stopped = false;
    let checking = false;
    const tick = async () => {
      if (checking) return;

      checking = true;
      try {
        if ((await isWindowVisible()) && !stopped) await refresh();
      } catch {
        // Wait for the next tick if the native window state cannot be read.
      } finally {
        checking = false;
      }
    };

    const interval = window.setInterval(() => void tick(), 30_000);
    return () => {
      stopped = true;
      window.clearInterval(interval);
    };
  }, [enabled, refresh]);
}
