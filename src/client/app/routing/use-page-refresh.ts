import { APP_OPERATION_ROUTES, getAppDetailLocation, type AppLocationPath } from "@/shared/routes";
import type { OperationSnapshot } from "@contracts/contracts.ts";
import { useState } from "react";

export function usePageRefresh({
  resourcePath,
  operations,
  runtimeRunning,
  refresh,
  refreshStartup,
  loadOperations,
}: {
  resourcePath: AppLocationPath;
  operations: OperationSnapshot[];
  runtimeRunning: boolean;
  refresh(): Promise<void>;
  refreshStartup(): Promise<void>;
  loadOperations(): Promise<OperationSnapshot[] | undefined>;
}) {
  const currentDetail = getAppDetailLocation(resourcePath);
  const [operationsRefreshRevision, setOperationsRefreshRevision] = useState(0);
  const [detailRefreshRevision, setDetailRefreshRevision] = useState(0);
  const [settingsRefreshRevision, setSettingsRefreshRevision] = useState(0);
  const latestFinishedRuntimeOperation = operations.find(
    ({ status, target }) =>
      target.resource === "runtime" && status !== "queued" && status !== "running",
  );
  const settingsRefreshToken = `${settingsRefreshRevision}:${latestFinishedRuntimeOperation?.id ?? ""}:${latestFinishedRuntimeOperation?.status ?? ""}`;
  const detailOperationResource =
    currentDetail?.type === "instance" ? "runtime" : currentDetail?.type;
  const latestFinishedDetailOperation = currentDetail
    ? operations.find(
        ({ status, target }) =>
          target.resource === detailOperationResource &&
          status !== "queued" &&
          status !== "running" &&
          (target.id === currentDetail.identifier || target.name === currentDetail.identifier),
      )
    : undefined;
  const detailRefreshToken = `${detailRefreshRevision}:${latestFinishedDetailOperation?.id ?? ""}:${latestFinishedDetailOperation?.status ?? ""}`;
  const refreshPage = () => {
    if (APP_OPERATION_ROUTES.some(({ path }) => path === resourcePath)) {
      setOperationsRefreshRevision((value) => value + 1);
      void loadOperations();
      return;
    }
    if (
      resourcePath === "/settings" ||
      resourcePath === "/docker-plugins" ||
      resourcePath.startsWith("/builds") ||
      resourcePath === "/build-cache" ||
      resourcePath.startsWith("/instances")
    ) {
      setSettingsRefreshRevision((value) => value + 1);
    }
    if (currentDetail) setDetailRefreshRevision((value) => value + 1);
    if (!runtimeRunning) void refreshStartup();
    void refresh();
  };

  return {
    refreshPage,
    operationsRefreshRevision,
    settingsRefreshRevision,
    settingsRefreshToken,
    detailRefreshToken,
  };
}
