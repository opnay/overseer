import { Alert } from "@opnay/city-ds-react/alert";
import { Badge } from "@opnay/city-ds-react/badge";
import { Button } from "@opnay/city-ds-react/button";
import { Meter } from "@opnay/city-ds-react/meter";
import { Select } from "@opnay/city-ds-react/select";
import { Skeleton } from "@opnay/city-ds-react/skeleton";
import { SegmentedControl } from "@opnay/city-ds-react/segmented-control";
import { Timeline } from "@opnay/city-ds-react/timeline";
import { Check, Circle, Clock, X, ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import type { BuildStep, BuildStepsResponse } from "@contracts/builds.ts";
import { LogViewer } from "@/shared/ui/log-viewer";
import { formatBuildDuration, type BuildRequestState } from "../model/build-history.ts";

import { buildGraph, buildStage, connectedStageSteps } from "../model/build-graph.ts";

type StepFilter = "all" | "failed" | "cached";
type StepOrder = "build" | "reverse";

const filterOptions = [
  { label: "모든 단계", value: "all" },
  { label: "실패 단계", value: "failed" },
  { label: "캐시 단계", value: "cached" },
] as const;

const orderOptions = [
  { label: "의존 순", value: "build" },
  { label: "의존 역순", value: "reverse" },
] as const;

function isKnownDuration(value: number | undefined): value is number {
  return value !== undefined && Number.isFinite(value) && value >= 0;
}

function StepSelect({
  ariaLabel,
  onChange,
  options,
  value,
}: {
  ariaLabel: string;
  onChange(value: string): void;
  options: ReadonlyArray<{ label: string; value: string }>;
  value: string;
}) {
  return (
    <Select.Root
      items={Object.fromEntries(
        options.map(({ label, value: optionValue }) => [optionValue, label]),
      )}
      onValueChange={(nextValue) => nextValue && onChange(String(nextValue))}
      size="sm"
      value={value}
    >
      <Select.Trigger aria-label={ariaLabel}>
        <Select.Value />
        <Select.Icon />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner>
          <Select.Popup>
            <Select.List>
              {options.map((option) => (
                <Select.Item key={option.value} value={option.value}>
                  <Select.ItemIndicator />
                  <Select.ItemText>{option.label}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

function StepDuration({ maxDuration, step }: { maxDuration: number; step: BuildStep }) {
  if (!isKnownDuration(step.durationMs) || step.durationMs === 0) return null;

  return (
    <div className="overseer-build-step-duration">
      {maxDuration > 0 ? (
        <Meter.Root
          aria-label={`${step.name} 단계 상대 소요 시간`}
          getAriaValueText={(_formattedValue, value) =>
            `${formatBuildDuration({ durationMs: value, startedAt: "" })}`
          }
          max={maxDuration}
          size="sm"
          value={step.durationMs}
        >
          <Meter.Track>
            <Meter.Indicator />
          </Meter.Track>
        </Meter.Root>
      ) : null}
    </div>
  );
}

function StepOutput({ step }: { step: BuildStep }) {
  return (
    <div className="overseer-build-step-output">
      {step.error ? (
        <Alert.Root tone="destructive">
          <Alert.Title level={3}>단계 오류</Alert.Title>
          <Alert.Description>{step.error}</Alert.Description>
        </Alert.Root>
      ) : null}
      {step.log.trim() ? (
        <LogViewer
          ariaLabel={`${step.name} 단계 출력`}
          emptyMessage="이 단계의 출력이 없습니다."
          height="default"
          value={step.log}
        />
      ) : null}
      {step.logTruncated ? (
        <p className="city-text-supporting">표시 길이 제한으로 출력의 일부만 보여줍니다.</p>
      ) : null}
    </div>
  );
}

function LoadingSteps() {
  return (
    <section aria-label="빌드 단계 불러오는 중" className="overseer-detail-loading">
      <Skeleton />
      <Skeleton className="overseer-loading-table" />
    </section>
  );
}

export function BuildAnalysisSection({
  onOpenLogs,
  onRetry,
  state,
}: {
  onOpenLogs(): void;
  onRetry(): void;
  state?: BuildRequestState<BuildStepsResponse>;
}) {
  const [selectedStage, setSelectedStage] = useState<string>();
  const [filter, setFilter] = useState<StepFilter>("all");
  const [view, setView] = useState<"graph" | "duration">("graph");
  const [order, setOrder] = useState<StepOrder>("build");
  const [expandedStepId, setExpandedStepId] = useState<string>();
  const [jumpTarget, setJumpTarget] = useState<string>();
  useEffect(() => {
    if (!jumpTarget) return;
    const target = document.getElementById(`build-step-${encodeURIComponent(jumpTarget)}`);
    target?.scrollIntoView?.({ block: "center" });
    target?.focus();
    setJumpTarget(undefined);
  }, [jumpTarget]);

  if (!state?.data && state?.loading !== false) return <LoadingSteps />;

  if (!state?.data && state?.error?.code === "build_running") {
    return (
      <Alert.Root tone="info">
        <Alert.Title level={2}>진행 중인 빌드의 단계 기록은 제공되지 않습니다.</Alert.Title>
        <Alert.Description>빌드가 완료된 뒤 단계와 출력을 확인해 주세요.</Alert.Description>
      </Alert.Root>
    );
  }

  if (!state?.data && state?.error) {
    return (
      <Alert.Root tone="destructive">
        <Alert.Title level={2}>빌드 단계 정보를 불러오지 못했습니다.</Alert.Title>
        <Alert.Description>{state.error.message}</Alert.Description>
        <Alert.Action>
          <Button
            onClick={state.error.code === "build_steps_too_large" ? onOpenLogs : onRetry}
            size="sm"
            variant="outline"
          >
            {state.error.code === "build_steps_too_large" ? "보관 로그 보기" : "다시 시도"}
          </Button>
        </Alert.Action>
      </Alert.Root>
    );
  }

  if (!state?.data) return <LoadingSteps />;

  const steps = state.data.steps;
  const failedSteps = steps.filter((step) => step.status === "failed");
  const maxDuration = Math.max(0, ...steps.map((step) => step.durationMs).filter(isKnownDuration));
  const connected = selectedStage ? connectedStageSteps(steps, selectedStage) : undefined;
  const visibleSteps = steps.filter((step) => {
    if (connected && !connected.has(step.id)) return false;
    if (filter === "failed") return step.status === "failed";
    if (filter === "cached") return step.cached;
    return true;
  });
  const stages = [
    ...new Set(
      steps.map((step) => buildStage(step.name)).filter((stage): stage is string => Boolean(stage)),
    ),
  ].sort();
  const stagePalette = ["blue", "amber", "green", "red"];
  const stageColors = new Map(
    stages.map((stage, index) => [
      stage,
      `var(--city-palette-${stagePalette[index % stagePalette.length]}-500)`,
    ]),
  );
  const graph =
    view === "graph"
      ? buildGraph(steps, new Set(visibleSteps.map((step) => step.id)), order === "reverse")
      : undefined;
  const orderedSteps = !graph
    ? [...visibleSteps].sort(
        (left, right) =>
          (isKnownDuration(right.durationMs) ? right.durationMs : -1) -
          (isKnownDuration(left.durationMs) ? left.durationMs : -1),
      )
    : graph.rows.map((row) => row.step);

  function jumpToFailedStep(step: BuildStep) {
    setFilter("all");
    setSelectedStage(undefined);
    setView("graph");
    setExpandedStepId(step.id);
    setJumpTarget(step.id);
  }

  return (
    <section
      aria-busy={state.loading || undefined}
      aria-label="빌드 단계 분석"
      className="overseer-detail-section"
    >
      {state.error ? (
        <Alert.Root tone="warning">
          <Alert.Title level={2}>새 단계 기록을 불러오지 못했습니다.</Alert.Title>
          <Alert.Description>
            {state.error.message} 이전에 불러온 기록을 표시합니다.
          </Alert.Description>
          <Alert.Action>
            <Button onClick={onRetry} size="sm" variant="outline">
              다시 시도
            </Button>
          </Alert.Action>
        </Alert.Root>
      ) : null}
      <div className="overseer-build-step-toolbar">
        <div className="overseer-build-step-controls">
          <SegmentedControl<"graph" | "duration">
            aria-label="단계 분석 보기"
            className="p-0"
            size="sm"
            value={view}
            onValueChange={setView}
          >
            <SegmentedControl.Item value="graph">의존 그래프</SegmentedControl.Item>
            <SegmentedControl.Item value="duration">소요 시간</SegmentedControl.Item>
          </SegmentedControl>
          <StepSelect
            ariaLabel="단계 필터"
            onChange={(value) => setFilter(value as StepFilter)}
            options={filterOptions}
            value={filter}
          />
          {view === "graph" && (
            <StepSelect
              ariaLabel="그래프 방향"
              onChange={(value) => setOrder(value as StepOrder)}
              options={orderOptions}
              value={order}
            />
          )}
        </div>
        <Button onClick={onRetry} size="sm" variant="outline">
          새로고침
        </Button>
        {failedSteps.length > 0 ? (
          <div className="overseer-build-step-failures">
            <Badge appearance="subtle" size="sm" tone="destructive">
              실패 {failedSteps.length}개
            </Badge>
            <Button
              onClick={() => {
                const current = failedSteps.findIndex((step) => step.id === expandedStepId);
                jumpToFailedStep(failedSteps[(current + 1) % failedSteps.length]!);
              }}
              size="sm"
              variant="ghost"
            >
              {failedSteps.some((step) => step.id === expandedStepId) && failedSteps.length > 1
                ? "다음 실패 단계로 이동"
                : "실패 단계로 이동"}
            </Button>
          </div>
        ) : null}
      </div>
      {stages.length > 0 ? (
        <div className="overseer-build-stage-legend" aria-label="빌드 스테이지 필터">
          {stages.map((stage) => (
            <Button
              key={stage}
              size="xsm"
              variant={selectedStage === stage ? "secondary" : "outline"}
              aria-pressed={selectedStage === stage}
              onClick={() => {
                setSelectedStage(selectedStage === stage ? undefined : stage);
                setFilter("all");
              }}
            >
              <svg aria-hidden="true" width="16" height="12">
                <path d="M 0 6 H 16" stroke={stageColors.get(stage)} strokeWidth="2" />
              </svg>
              {stage}
            </Button>
          ))}
        </div>
      ) : null}
      {steps.length === 0 ? (
        <p className="overseer-detail-empty-copy">기록된 빌드 단계가 없습니다.</p>
      ) : orderedSteps.length === 0 ? (
        <p className="overseer-detail-empty-copy">선택한 조건에 맞는 단계가 없습니다.</p>
      ) : (
        <Timeline.Root
          aria-label="빌드 단계"
          density="compact"
          className="overseer-build-graph"
          style={
            {
              "--build-graph-width": `${(graph?.laneCount ?? 1) * 24}px`,
            } as CSSProperties
          }
        >
          {orderedSteps.map((step, index) => {
            const graphRow = graph?.rows[index];
            const canExpand = Boolean(step.log.trim() || step.error || step.logTruncated);
            const StepTrigger = canExpand ? Button : "div";
            const expanded = canExpand && expandedStepId === step.id;
            const StatusIcon =
              step.status === "failed"
                ? X
                : step.status === "succeeded"
                  ? Check
                  : step.status === "running"
                    ? Clock
                    : Circle;
            const statusLabel =
              step.status === "succeeded"
                ? step.cached
                  ? "캐시 성공"
                  : "성공"
                : step.status === "failed"
                  ? "실패"
                  : step.status === "running"
                    ? "진행 중"
                    : "대기";
            const statusColor =
              step.status === "succeeded" && !step.cached
                ? "var(--city-color-success)"
                : step.status === "failed"
                  ? "var(--city-color-destructive)"
                  : "var(--city-color-muted-foreground)";
            return (
              <Timeline.Item
                key={step.id}
                id={`build-step-${encodeURIComponent(step.id)}`}
                aria-label={step.name}
                tabIndex={-1}
              >
                {graph && graphRow && graphRow.lines.length > 0 ? (
                  <svg
                    className="overseer-build-graph-lines"
                    aria-hidden="true"
                    viewBox={`0 0 ${graph.laneCount * 24} 100`}
                    preserveAspectRatio="none"
                  >
                    {graphRow.lines.map((line, lineIndex) => {
                      const from = line.from * 24 + 12;
                      const to = line.to * 24 + 12;
                      return (
                        <path
                          key={lineIndex}
                          d={`M ${from} 0 L ${from} 65 C ${from} 85 ${to} 85 ${to} 100`}
                          style={{ stroke: line.stage ? stageColors.get(line.stage) : undefined }}
                          vectorEffect="non-scaling-stroke"
                        />
                      );
                    })}
                  </svg>
                ) : null}
                <StepTrigger
                  className="overseer-build-step-trigger"
                  {...(canExpand
                    ? {
                        variant: "ghost" as const,
                        "aria-label": `${step.name} 출력 ${expanded ? "접기" : "펼치기"}`,
                        "aria-expanded": expanded,
                        "aria-controls": `build-output-${encodeURIComponent(step.id)}`,
                        onClick: () => setExpandedStepId(expanded ? undefined : step.id),
                      }
                    : {})}
                >
                  <span
                    className="overseer-build-graph-marker"
                    style={{ paddingLeft: `${(graphRow?.lane ?? 0) * 24}px` }}
                  >
                    <Timeline.Indicator
                      render={<span />}
                      appearance="outline"
                      color={statusColor}
                      style={{ backgroundColor: "var(--city-color-surface)" }}
                      aria-hidden={false}
                      role="img"
                      aria-label={statusLabel}
                      title={statusLabel}
                    >
                      <StatusIcon aria-hidden="true" />
                    </Timeline.Indicator>
                  </span>
                  <span className="overseer-build-step-summary">
                    <Timeline.Title render={<span />} className="overseer-build-step-name">
                      {step.name}
                    </Timeline.Title>
                    {graphRow && graphRow.hiddenInputs > 0 ? (
                      <span className="city-text-supporting">
                        표시되지 않은 선행 단계 {graphRow.hiddenInputs}개
                      </span>
                    ) : null}
                    {step.status !== "succeeded" || step.durationMs !== 0 ? (
                      <span className="overseer-build-step-metadata">
                        {step.status !== "succeeded" ? <span>{statusLabel}</span> : null}
                        {step.durationMs !== 0 ? (
                          <span>
                            {isKnownDuration(step.durationMs)
                              ? formatBuildDuration({
                                  durationMs: step.durationMs,
                                  startedAt: step.startedAt ?? "",
                                })
                              : "—"}
                          </span>
                        ) : null}
                      </span>
                    ) : null}
                  </span>
                  {canExpand ? (
                    expanded ? (
                      <ChevronUp aria-hidden="true" size={14} />
                    ) : (
                      <ChevronDown aria-hidden="true" size={14} />
                    )
                  ) : null}
                </StepTrigger>
                <Timeline.Content className="overseer-build-step-details">
                  {view === "duration" ? (
                    <StepDuration maxDuration={maxDuration} step={step} />
                  ) : null}
                  <div id={`build-output-${encodeURIComponent(step.id)}`} hidden={!expanded}>
                    {expanded ? <StepOutput step={step} /> : null}
                  </div>
                </Timeline.Content>
              </Timeline.Item>
            );
          })}
        </Timeline.Root>
      )}
    </section>
  );
}
