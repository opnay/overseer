import { Item } from "@opnay/city-ds-react/item";
import { DataList } from "@opnay/city-ds-react/data-list";
import { Alert } from "@opnay/city-ds-react/alert";
import { Badge } from "@opnay/city-ds-react/badge";
import { Button } from "@opnay/city-ds-react/button";
import { Skeleton } from "@opnay/city-ds-react/skeleton";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import type {
  BuildDetailResponse,
  BuildLogsResponse,
  BuildStepsResponse,
  RelatedBuildsResponse,
} from "@contracts/builds.ts";
import { apiRequest } from "@/shared/api";
import { formatDateTime } from "@/shared/lib/date-time";
import { LogViewer } from "@/shared/ui/log-viewer";
import { SectionedWorkspace } from "@/shared/ui/sectioned-workspace";
import { useUrlSection } from "@/shared/lib/url-section";
import { BuildAnalysisSection } from "./build-analysis-section.tsx";
import { RelatedBuildsSection } from "./related-builds-section.tsx";
import {
  buildDetailRequestPath,
  buildsListPath,
  buildLogsRequestPath,
  buildStepsRequestPath,
  buildRequestFailure,
  buildStatusPresentation,
  formatBuildDuration,
  isAbortError,
  relatedBuildsRequestPath,
  type BuildRequestState,
} from "../model/build-history.ts";

type BuildDetailSection = "analysis" | "inputs" | "logs" | "overview" | "related";

const sectionPresentation: Record<BuildDetailSection, { description: string; label: string }> = {
  analysis: {
    description: "실패한 단계와 캐시, 단계별 소요 시간과 출력을 확인합니다.",
    label: "단계·분석",
  },
  inputs: {
    description: "빌드 설정과 사용한 소스·이미지, 결과 메타데이터를 확인합니다.",
    label: "빌드 메타데이터",
  },
  logs: {
    description: "BuildKit 기록에서 제공한 빌드 출력을 확인합니다.",
    label: "로그",
  },
  related: { label: "이전 빌드", description: "같은 조건으로 실행한 이전 빌드를 확인합니다." },
  overview: {
    description: "빌드 결과, 시각과 단계 요약을 확인합니다.",
    label: "개요",
  },
};

const sectionOrder: BuildDetailSection[] = ["overview", "analysis", "logs", "inputs", "related"];
const detailNavigation = [
  {
    items: sectionOrder.map((value) => ({ label: sectionPresentation[value].label, value })),
    label: "빌드",
  },
];

function Definition({ label, value }: { label: string; value: ReactNode }) {
  return (
    <DataList.Item>
      <DataList.Label>{label}</DataList.Label>
      <DataList.Value>{value}</DataList.Value>
    </DataList.Item>
  );
}

function BuildStatusBadge({ status }: { status: keyof typeof buildStatusPresentation }) {
  const presentation = buildStatusPresentation[status];
  return (
    <Badge appearance="subtle" size="sm" tone={presentation.tone}>
      {presentation.label}
    </Badge>
  );
}

function BuildErrorAlert({
  code,
  message,
  onRetry,
  title,
}: {
  code?: string;
  message: string;
  onRetry(): void;
  title: string;
}) {
  return (
    <Alert.Root tone="destructive">
      <Alert.Title level={2}>{title}</Alert.Title>
      <Alert.Description>{message}</Alert.Description>
      {code === "build_instance_changed" || code === "build_not_found" ? null : (
        <Alert.Action>
          {code === "buildx_unavailable" ? (
            <Button
              nativeButton={false}
              render={<Link to="/docker-plugins" />}
              size="sm"
              variant="outline"
            >
              CLI 도구 열기
            </Button>
          ) : (
            <Button onClick={onRetry} size="sm" variant="outline">
              다시 시도
            </Button>
          )}
        </Alert.Action>
      )}
    </Alert.Root>
  );
}

function detailErrorTitle(code?: string): string {
  if (code === "build_not_found") return "빌드 기록을 찾을 수 없습니다.";
  if (code === "build_instance_changed") return "활성 엔진이 변경되었습니다.";
  if (code === "buildx_unavailable") return "Buildx를 사용할 수 없습니다.";
  return "빌드 상세를 불러오지 못했습니다.";
}

function DetailSkeleton() {
  return (
    <section aria-label="빌드 상세 불러오는 중" className="overseer-detail-loading">
      <Skeleton />
      <Skeleton />
      <Skeleton className="overseer-loading-table" />
    </section>
  );
}

export function BuildDetailPage({
  activeInstance,
  id,
  refreshToken,
  searchParams,
}: {
  activeInstance: string;
  id: string;
  refreshToken: string;
  searchParams: URLSearchParams;
}) {
  const instance = searchParams.get("instance")?.trim() ?? "";
  const scopeKey = JSON.stringify([id, instance, activeInstance]);
  const [section, setSection, getSectionHref] = useUrlSection({
    defaultValue: "overview",
    values: sectionOrder,
  });
  const [requestRevision, setRequestRevision] = useState(0);
  const [detailState, setDetailState] = useState<BuildRequestState<BuildDetailResponse>>();
  const detailRequestKey = scopeKey;
  const visibleDetailState = detailState?.key === detailRequestKey ? detailState : undefined;
  const detail = visibleDetailState?.data;
  const [logsState, setLogsState] = useState<BuildRequestState<BuildLogsResponse>>();
  const buildStatus = detail?.build.status;
  const logRequestKey = JSON.stringify([scopeKey, buildStatus ?? "unavailable"]);
  const visibleLogsState = logsState?.key === logRequestKey ? logsState : undefined;
  const [stepsState, setStepsState] = useState<BuildRequestState<BuildStepsResponse>>();
  const stepsRequestKey = JSON.stringify([scopeKey, "steps"]);
  const visibleStepsState = stepsState?.key === stepsRequestKey ? stepsState : undefined;
  const [relatedState, setRelatedState] = useState<BuildRequestState<RelatedBuildsResponse>>();
  const relatedRequestKey = JSON.stringify([scopeKey, "related"]);
  const visibleRelatedState = relatedState?.key === relatedRequestKey ? relatedState : undefined;

  useEffect(() => {
    if (!instance) {
      setDetailState({
        error: {
          message: "상세 URL에 빌드 엔진 정보가 없습니다. 빌드 목록에서 다시 선택해 주세요.",
        },
        key: detailRequestKey,
        loading: false,
      });
      return;
    }

    const controller = new AbortController();
    setDetailState((previous) => {
      const current = previous?.key === detailRequestKey ? previous : undefined;
      return { data: current?.data, key: detailRequestKey, loading: true };
    });
    void apiRequest<BuildDetailResponse>(buildDetailRequestPath(id, instance), {
      signal: controller.signal,
    })
      .then((next) => {
        if (controller.signal.aborted) return;
        if (next.instance !== instance || next.build.id !== id) {
          throw new Error("응답한 빌드 기록이 요청한 엔진 또는 빌드와 다릅니다.");
        }
        setDetailState({ data: next, key: detailRequestKey, loading: false });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) return;
        setDetailState((previous) => {
          const current = previous?.key === detailRequestKey ? previous : undefined;
          return {
            data: current?.data,
            error: buildRequestFailure(error, "빌드 상세를 불러오지 못했습니다."),
            key: detailRequestKey,
            loading: false,
          };
        });
      });

    return () => controller.abort();
  }, [activeInstance, detailRequestKey, id, instance, refreshToken, requestRevision]);

  useEffect(() => {
    if (section !== "logs" || !instance || !buildStatus) return;
    if (buildStatus === "running") {
      setLogsState({
        key: logRequestKey,
        loading: false,
      });
      return;
    }

    const controller = new AbortController();
    setLogsState((previous) => {
      const current = previous?.key === logRequestKey ? previous : undefined;
      return { data: current?.data, key: logRequestKey, loading: true };
    });
    void apiRequest<BuildLogsResponse>(buildLogsRequestPath(id, instance), {
      signal: controller.signal,
    })
      .then((next) => {
        if (controller.signal.aborted) return;
        if (next.instance !== instance) {
          throw new Error("응답한 로그가 요청한 엔진과 다릅니다.");
        }
        setLogsState({ data: next, key: logRequestKey, loading: false });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) return;
        setLogsState((previous) => {
          const current = previous?.key === logRequestKey ? previous : undefined;
          return {
            data: current?.data,
            error: buildRequestFailure(error, "빌드 로그를 불러오지 못했습니다."),
            key: logRequestKey,
            loading: false,
          };
        });
      });

    return () => controller.abort();
  }, [buildStatus, id, instance, logRequestKey, refreshToken, requestRevision, section]);

  useEffect(() => {
    if (section !== "analysis" || !instance) return;

    const controller = new AbortController();
    setStepsState((previous) => {
      const current = previous?.key === stepsRequestKey ? previous : undefined;
      return { data: current?.data, key: stepsRequestKey, loading: true };
    });
    void apiRequest<BuildStepsResponse>(buildStepsRequestPath(id, instance), {
      signal: controller.signal,
    })
      .then((next) => {
        if (controller.signal.aborted) return;
        if (next.instance !== instance || next.buildId !== id) {
          throw new Error("응답한 단계 기록이 요청한 엔진 또는 빌드와 다릅니다.");
        }
        setStepsState({ data: next, key: stepsRequestKey, loading: false });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) return;
        setStepsState((previous) => {
          const current = previous?.key === stepsRequestKey ? previous : undefined;
          return {
            data: current?.data,
            error: buildRequestFailure(error, "빌드 단계 정보를 불러오지 못했습니다."),
            key: stepsRequestKey,
            loading: false,
          };
        });
      });

    return () => controller.abort();
  }, [id, instance, refreshToken, requestRevision, section, stepsRequestKey]);

  useEffect(() => {
    if (section !== "related" || !instance) return;

    const controller = new AbortController();
    setRelatedState((previous) => {
      const current = previous?.key === relatedRequestKey ? previous : undefined;
      return { data: current?.data, key: relatedRequestKey, loading: true };
    });
    void apiRequest<RelatedBuildsResponse>(relatedBuildsRequestPath(id, instance), {
      signal: controller.signal,
    })
      .then((next) => {
        if (controller.signal.aborted) return;
        if (next.instance !== instance || next.buildId !== id) {
          throw new Error("응답한 이전 빌드가 요청한 엔진 또는 빌드와 다릅니다.");
        }
        setRelatedState({ data: next, key: relatedRequestKey, loading: false });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) return;
        setRelatedState((previous) => {
          const current = previous?.key === relatedRequestKey ? previous : undefined;
          return {
            data: current?.data,
            error: buildRequestFailure(error, "이전 빌드 분석을 불러오지 못했습니다."),
            key: relatedRequestKey,
            loading: false,
          };
        });
      });

    return () => controller.abort();
  }, [id, instance, refreshToken, requestRevision, relatedRequestKey, section]);

  const retry = () => setRequestRevision((revision) => revision + 1);
  const presentation = sectionPresentation[section];
  const logUnsupported =
    detail?.build.status === "running" || visibleLogsState?.error?.code === "build_running";

  return (
    <article className="overseer-detail-page" aria-label={`빌드 ${id}`}>
      {section !== "analysis" ? (
        <Button
          className="overseer-build-back"
          nativeButton={false}
          render={<Link to={buildsListPath(searchParams)} />}
          size="sm"
          variant="outline"
        >
          <ArrowLeft aria-hidden="true" size={14} />
          빌드 목록
        </Button>
      ) : null}

      {!instance ? (
        <Alert.Root tone="destructive">
          <Alert.Title level={2}>빌드 엔진을 확인할 수 없습니다.</Alert.Title>
          <Alert.Description>
            상세 URL에 엔진 정보가 없습니다. 빌드 목록에서 기록을 다시 선택해 주세요.
          </Alert.Description>
        </Alert.Root>
      ) : !detail && visibleDetailState?.error ? (
        <BuildErrorAlert
          code={visibleDetailState.error.code}
          message={visibleDetailState.error.message}
          onRetry={retry}
          title={detailErrorTitle(visibleDetailState.error.code)}
        />
      ) : null}

      {!detail ? (
        visibleDetailState?.loading === false || !instance ? null : (
          <DetailSkeleton />
        )
      ) : (
        <>
          {visibleDetailState.error ? (
            <BuildErrorAlert
              code={visibleDetailState.error.code}
              message={visibleDetailState.error.message}
              onRetry={retry}
              title="빌드 상세를 새로 고치지 못했습니다."
            />
          ) : null}
          <SectionedWorkspace<BuildDetailSection>
            category="빌드"
            hideHeader
            description={presentation.description}
            getSectionHref={getSectionHref}
            groups={detailNavigation}
            navigationLabel="빌드 상세 메뉴"
            onSectionChange={setSection}
            section={section}
            title={presentation.label}
          >
            {section === "overview" ? (
              <>
                <section className="overseer-detail-section">
                  <header>
                    <div>
                      <h3 className="city-text-subsection-title">빌드 정보</h3>
                    </div>
                  </header>
                  <DataList.Root orientation="horizontal" density="compact" dividers>
                    <Definition
                      label="상태"
                      value={<BuildStatusBadge status={detail.build.status} />}
                    />
                    <Definition
                      label="시작 시각"
                      value={
                        <time dateTime={detail.build.startedAt}>
                          {formatDateTime(detail.build.startedAt)}
                        </time>
                      }
                    />
                    <Definition label="소요 시간" value={formatBuildDuration(detail.build)} />
                    <Definition label="이름" value={detail.build.name || detail.build.id} />
                    <Definition
                      label="완료 시각"
                      value={
                        detail.build.completedAt ? (
                          <time dateTime={detail.build.completedAt}>
                            {formatDateTime(detail.build.completedAt)}
                          </time>
                        ) : (
                          "—"
                        )
                      }
                    />
                    <Definition
                      label="완료 단계 / 전체"
                      value={
                        detail.build.completedSteps !== undefined &&
                        detail.build.totalSteps !== undefined
                          ? `${detail.build.completedSteps} / ${detail.build.totalSteps}`
                          : "—"
                      }
                    />
                    <Definition
                      label="캐시 단계 / 전체"
                      value={
                        detail.build.cachedSteps !== undefined &&
                        detail.build.totalSteps !== undefined
                          ? `${detail.build.cachedSteps} / ${detail.build.totalSteps}`
                          : "—"
                      }
                    />
                  </DataList.Root>
                </section>
                {detail.build.error || detail.build.status === "failed" ? (
                  <section className="overseer-detail-section">
                    <header>
                      <div>
                        <h3 className="city-text-subsection-title">빌드 오류</h3>
                      </div>
                    </header>
                    {detail.build.error ? (
                      <LogViewer
                        ariaLabel="빌드 오류 출력"
                        emptyMessage="오류 출력이 없습니다."
                        height="compact"
                        value={detail.build.error}
                      />
                    ) : (
                      <p className="overseer-detail-empty-copy">
                        저장된 빌드 오류 출력이 없습니다.
                      </p>
                    )}
                    <Button onClick={() => setSection("analysis")} size="sm" variant="outline">
                      실패 단계 확인
                    </Button>
                  </section>
                ) : null}
              </>
            ) : section === "related" ? (
              <RelatedBuildsSection
                key={id}
                buildId={id}
                instance={instance}
                onRetry={retry}
                searchParams={searchParams}
                state={visibleRelatedState}
              />
            ) : section === "analysis" ? (
              <BuildAnalysisSection
                onOpenLogs={() => setSection("logs")}
                onRetry={retry}
                state={visibleStepsState}
              />
            ) : section === "logs" ? (
              logUnsupported ? (
                <Alert.Root tone="info">
                  <Alert.Title level={2}>진행 중인 빌드의 로그는 지원하지 않습니다.</Alert.Title>
                  <Alert.Description>빌드가 완료된 뒤 로그를 확인해 주세요.</Alert.Description>
                </Alert.Root>
              ) : (
                <>
                  {visibleLogsState?.error ? (
                    <Alert.Root tone="destructive">
                      <Alert.Title level={2}>빌드 로그를 불러오지 못했습니다.</Alert.Title>
                      <Alert.Description>{visibleLogsState.error.message}</Alert.Description>
                      <Alert.Action>
                        <Button onClick={retry} size="sm" variant="outline">
                          다시 시도
                        </Button>
                      </Alert.Action>
                    </Alert.Root>
                  ) : null}
                  <LogViewer
                    ariaLabel="빌드 로그"
                    context={<code>BuildKit 빌드 기록</code>}
                    emptyMessage="로그가 없습니다."
                    height="expanded"
                    loading={visibleLogsState?.loading ?? true}
                    value={visibleLogsState?.data?.logs.text ?? ""}
                  />
                </>
              )
            ) : (
              <div className="overseer-detail-section-list">
                <section className="overseer-detail-section">
                  <header>
                    <div>
                      <h3 className="city-text-subsection-title">빌드 설정</h3>
                    </div>
                  </header>
                  <DataList.Root orientation="horizontal" density="compact" dividers>
                    <Definition
                      label="컨텍스트"
                      value={detail.build.context ? <code>{detail.build.context}</code> : "—"}
                    />
                    <Definition
                      label="Dockerfile"
                      value={detail.build.dockerfile ? <code>{detail.build.dockerfile}</code> : "—"}
                    />
                    <Definition
                      label="대상"
                      value={detail.build.target ? <code>{detail.build.target}</code> : "—"}
                    />
                    <Definition
                      label="플랫폼"
                      value={
                        detail.build.platforms.length > 0 ? detail.build.platforms.join(", ") : "—"
                      }
                    />
                    <Definition
                      label="저장소"
                      value={detail.build.repository ? <code>{detail.build.repository}</code> : "—"}
                    />
                    <Definition
                      label="Revision"
                      value={detail.build.revision ? <code>{detail.build.revision}</code> : "—"}
                    />
                  </DataList.Root>
                </section>
                <section className="overseer-detail-section">
                  <header>
                    <div>
                      <h3 className="city-text-subsection-title">사용한 소스·이미지</h3>
                    </div>
                  </header>
                  {detail.build.materials.length === 0 ? (
                    <p className="overseer-detail-empty-copy">기록된 소스나 이미지가 없습니다.</p>
                  ) : (
                    <Item.Group>
                      {detail.build.materials.map((material, index) => (
                        <Item.Root
                          appearance="band"
                          key={`${material.uri}-${material.digest ?? ""}-${index}`}
                        >
                          <Item.Content>
                            <Item.Title>
                              <code className="break-all">
                                {material.uri.replace(/^pkg:/i, "")}
                              </code>
                            </Item.Title>
                            {material.digest && (
                              <Item.Description>
                                <code className="break-all">{material.digest}</code>
                              </Item.Description>
                            )}
                          </Item.Content>
                        </Item.Root>
                      ))}
                    </Item.Group>
                  )}
                </section>
                <section className="overseer-detail-section">
                  <header>
                    <div>
                      <h3 className="city-text-subsection-title">결과 메타데이터</h3>
                    </div>
                  </header>
                  {detail.build.outputs.length === 0 ? (
                    <p className="overseer-detail-empty-copy">기록된 결과 메타데이터가 없습니다.</p>
                  ) : (
                    <Item.Group>
                      {detail.build.outputs.map((attachment, index) => (
                        <Item.Root
                          appearance="band"
                          key={`${attachment.type}-${attachment.digest}-${attachment.platform ?? ""}-${index}`}
                        >
                          <Item.Content>
                            <Item.Title>
                              <code className="break-all">{attachment.type}</code>
                            </Item.Title>
                            <Item.Description>
                              <code className="break-all">{attachment.digest}</code>
                            </Item.Description>
                            {attachment.platform && (
                              <Item.Description>
                                <code>{attachment.platform}</code>
                              </Item.Description>
                            )}
                          </Item.Content>
                        </Item.Root>
                      ))}
                    </Item.Group>
                  )}
                </section>
              </div>
            )}
          </SectionedWorkspace>
        </>
      )}
    </article>
  );
}
