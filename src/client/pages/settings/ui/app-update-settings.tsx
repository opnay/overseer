import { Button } from "@opnay/city-ds-react/button";
import { Item } from "@opnay/city-ds-react/item";
import { Progress } from "@opnay/city-ds-react/progress";
import { Download, ExternalLink } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { ActionErrorBanner, failedActionButtonProps } from "@/shared/ui/action-error";
import {
  checkAppUpdate,
  installAppUpdate,
  readAppVersion,
  supportsAppUpdates,
  type AppUpdateCheck,
  type AppUpdateProgress,
} from "../api/app-updates.ts";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function AppUpdateSettings() {
  const desktop = supportsAppUpdates();
  const errorDescriptionId = useId();
  const [version, setVersion] = useState<string>();
  const [result, setResult] = useState<AppUpdateCheck>();
  const [phase, setPhase] = useState<"idle" | "checking" | "installing">(
    desktop ? "checking" : "idle",
  );
  const [checkRevision, setCheckRevision] = useState(0);
  const [progress, setProgress] = useState<AppUpdateProgress>();
  const [error, setError] = useState<{
    action?: "check" | "install";
    message: string;
  }>();

  useEffect(() => {
    if (!desktop) return;
    let cancelled = false;
    void readAppVersion().then(
      (value) => {
        if (!cancelled) setVersion((current) => current ?? value);
      },
      // The update check also supplies the version and reports its own failure.
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [desktop]);

  useEffect(() => {
    if (!desktop) return;
    let cancelled = false;
    void checkAppUpdate().then(
      (next) => {
        if (cancelled) return;
        setVersion(next.currentVersion);
        setResult(next);
        setPhase("idle");
      },
      (reason) => {
        if (cancelled) return;
        setError({ action: "check", message: errorMessage(reason) });
        setPhase("idle");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [desktop, checkRevision]);

  const check = () => {
    setPhase("checking");
    setError(undefined);
    setResult(undefined);
    setCheckRevision((revision) => revision + 1);
  };

  const install = async () => {
    setPhase("installing");
    setError(undefined);
    setProgress({ state: "downloading", downloaded: 0, total: null });
    try {
      await installAppUpdate(setProgress);
    } catch (reason) {
      setError({ action: "install", message: errorMessage(reason) });
      setProgress(undefined);
      setPhase("idle");
    }
  };

  const percentage =
    progress?.state === "downloading" && progress.total
      ? Math.min(100, Math.round((progress.downloaded / progress.total) * 100))
      : null;
  const updateVersion = result?.version;
  const releaseUrl = updateVersion
    ? `https://github.com/opnay/overseer/releases/tag/v${encodeURIComponent(updateVersion)}`
    : undefined;
  const progressLabel =
    progress?.state === "installing"
      ? "업데이트 서명을 확인하고 설치하고 있습니다."
      : progress?.state === "restarting"
        ? "설치를 마쳤습니다. 앱을 다시 시작하고 있습니다."
        : "업데이트를 다운로드하고 있습니다.";

  return (
    <div className="flex flex-col gap-3">
      <Item.Root
        appearance="outline"
        aria-labelledby="overseer-settings-updates"
        className="overseer-settings-general-section bg-city-surface-raised p-5"
        render={<section />}
      >
        <Item.Media
          aria-hidden="true"
          variant="icon"
          className="size-(--city-control-lg) rounded-city-sm bg-city-muted text-city-muted-foreground"
        >
          <Download size={18} strokeWidth={1.8} />
        </Item.Media>
        <Item.Content>
          <div className="flex flex-wrap items-center gap-x-2">
            <Item.Title
              render={<h2 className="city-text-subsection-title" />}
              id="overseer-settings-updates"
            >
              업데이트 관리
            </Item.Title>
            {desktop && version ? (
              <span className="city-text-caption text-city-muted-foreground whitespace-nowrap">
                현재 {version}
              </span>
            ) : null}
          </div>
          <Item.Description
            aria-live="polite"
            className="flex flex-wrap items-baseline gap-x-2 gap-y-1"
          >
            {!desktop ? (
              "업데이트는 설치한 데스크톱 앱에서 사용할 수 있습니다."
            ) : updateVersion && releaseUrl ? (
              <>
                <span className="font-medium text-city-foreground">
                  업데이트 가능 {updateVersion}
                </span>
                <span className="whitespace-nowrap text-city-foreground">
                  (
                  <a
                    className="inline-flex items-center gap-1"
                    href={releaseUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    자세히
                    <ExternalLink aria-hidden="true" size={12} />
                  </a>
                  )
                </span>
              </>
            ) : result ? (
              "최신 버전입니다."
            ) : null}
          </Item.Description>
          {progress ? (
            <div aria-live="polite" className="flex flex-col gap-2">
              <p>{progressLabel}</p>
              <Progress.Root aria-label="앱 업데이트 진행률" value={percentage}>
                <Progress.Track>
                  <Progress.Indicator />
                </Progress.Track>
              </Progress.Root>
              <p className="text-city-muted-foreground">
                업데이트 중에는 새 작업을 시작할 수 없습니다. 설치 후 앱이 다시 실행됩니다.
              </p>
            </div>
          ) : null}
        </Item.Content>
        <Item.Actions>
          <Button
            {...failedActionButtonProps(error?.action === "check" ? errorDescriptionId : undefined)}
            disabled={!desktop || phase !== "idle"}
            onClick={check}
            variant="outline"
          >
            {phase === "checking" ? "업데이트 확인 중…" : "업데이트 확인"}
          </Button>
          {releaseUrl ? (
            <Button
              {...failedActionButtonProps(
                error?.action === "install" ? errorDescriptionId : undefined,
              )}
              disabled={phase !== "idle"}
              onClick={() => void install()}
            >
              {phase === "installing" ? "업데이트 중…" : "업데이트 설치"}
            </Button>
          ) : null}
        </Item.Actions>
      </Item.Root>
      {error ? (
        <ActionErrorBanner
          descriptionId={errorDescriptionId}
          level={3}
          message={error.message}
          title="업데이트를 완료하지 못했습니다."
        />
      ) : null}
    </div>
  );
}
