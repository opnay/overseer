import { apiRequest } from "@/shared/api";
import type {
  ComposeProjectSummary,
  ContainerSummary,
  DashboardSnapshot,
  ImageSummary,
  NetworkSummary,
  OperationResource,
  VolumeSummary,
} from "@contracts/contracts.ts";
import { useCallback, useEffect, useRef, useState } from "react";

function actionError(error: unknown): string {
  return error instanceof Error ? error.message : "요청을 완료하지 못했습니다.";
}

export function useDashboard(refreshStartup: () => Promise<void>) {
  const [dashboard, setDashboard] = useState<DashboardSnapshot>();
  const [loadError, setLoadError] = useState<string>();
  const requestsInFlight = useRef(0);
  const latestRequest = useRef(0);
  const loadDashboard = useCallback(async (mode: "manual" | "quiet" | "automatic") => {
    if (mode === "automatic" && requestsInFlight.current > 0) return;

    const request = ++latestRequest.current;
    requestsInFlight.current += 1;
    if (mode === "manual") setLoadError(undefined);
    try {
      const next = await apiRequest<DashboardSnapshot>("/dashboard");
      if (request === latestRequest.current) {
        setDashboard(next);
        setLoadError(undefined);
      }
    } catch (error) {
      if (mode !== "automatic" && request === latestRequest.current) {
        setLoadError(actionError(error));
      }
    } finally {
      requestsInFlight.current -= 1;
    }
  }, []);
  const refresh = useCallback(
    (quiet = false) => loadDashboard(quiet ? "quiet" : "manual"),
    [loadDashboard],
  );
  const refreshAutomatically = useCallback(() => loadDashboard("automatic"), [loadDashboard]);
  const refreshResource = useCallback(
    async (resource: OperationResource) => {
      try {
        if (resource === "startup") {
          await Promise.all([refreshStartup(), refresh(true)]);
          return;
        }
        if (resource === "runtime") {
          await refresh(true);
          return;
        }
        if (resource === "dockerPlugin" || resource === "imageRepository") return;
        if (resource === "compose") {
          const { projects } = await apiRequest<{ projects: ComposeProjectSummary[] }>(
            "/compose/projects",
          );
          setDashboard((current) =>
            current ? { ...current, composeProjects: projects } : current,
          );
          return;
        }
        if (resource === "container") {
          const { containers } = await apiRequest<{ containers: ContainerSummary[] }>(
            "/containers",
          );
          setDashboard((current) => (current ? { ...current, containers } : current));
          return;
        }
        if (resource === "image") {
          const { images } = await apiRequest<{ images: ImageSummary[] }>("/images");
          setDashboard((current) => (current ? { ...current, images } : current));
          return;
        }
        if (resource === "volume") {
          const { volumes } = await apiRequest<{ volumes: VolumeSummary[] }>("/volumes");
          setDashboard((current) => (current ? { ...current, volumes } : current));
          return;
        }
        const { networks } = await apiRequest<{ networks: NetworkSummary[] }>("/networks");
        setDashboard((current) => (current ? { ...current, networks } : current));
      } catch (error) {
        setLoadError(actionError(error));
      }
    },
    [refresh, refreshStartup],
  );
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return { dashboard, loadError, refresh, refreshAutomatically, refreshResource };
}
