import { Alert } from "@opnay/city-ds-react/alert";
import { Badge } from "@opnay/city-ds-react/badge";
import { Button } from "@opnay/city-ds-react/button";
import { DataTableRegion } from "@opnay/city-ds-react/data-table-region";
import { Skeleton } from "@opnay/city-ds-react/skeleton";
import { Table } from "@opnay/city-ds-react/table";
import { Pagination } from "@opnay/city-ds-react/pagination";
import { useState } from "react";
import { Link } from "react-router";
import type { RelatedBuildsResponse } from "@contracts/builds.ts";
import { formatDateTime } from "@/shared/lib/date-time";
import {
  buildDetailPath,
  buildStatusPresentation,
  formatBuildDuration,
  type BuildRequestState,
} from "../model/build-history.ts";

function BuildStatusBadge({ status }: { status: keyof typeof buildStatusPresentation }) {
  const presentation = buildStatusPresentation[status];
  return (
    <Badge appearance="subtle" size="sm" tone={presentation.tone}>
      {presentation.label}
    </Badge>
  );
}

function LoadingRelatedBuilds() {
  return (
    <section aria-label="이전 빌드 찾는 중" className="overseer-detail-loading">
      <Skeleton />
      <Skeleton className="overseer-loading-table" />
    </section>
  );
}

export function RelatedBuildsSection({
  buildId,
  instance,
  onRetry,
  searchParams,
  state,
}: {
  buildId: string;
  instance: string;
  onRetry(): void;
  searchParams: URLSearchParams;
  state?: BuildRequestState<RelatedBuildsResponse>;
}) {
  const [page, setPage] = useState(1);
  if (!state?.data && state?.loading !== false) return <LoadingRelatedBuilds />;

  if (!state?.data && state?.error) {
    return (
      <Alert.Root tone="destructive">
        <Alert.Title level={4}>이전 빌드 분석을 불러오지 못했습니다.</Alert.Title>
        <Alert.Description>{state.error.message}</Alert.Description>
        <Alert.Action>
          <Button onClick={onRetry} size="sm" variant="outline">
            다시 시도
          </Button>
        </Alert.Action>
      </Alert.Root>
    );
  }

  if (!state?.data) return <LoadingRelatedBuilds />;

  const related = state.data;
  const totalPages = Math.max(1, Math.ceil(related.records.length / 5));
  const displayPage = Math.min(page, totalPages);
  const records = related.records.slice((displayPage - 1) * 5, displayPage * 5);
  const partial = related.failedCount > 0 || related.limited;

  return (
    <section
      aria-label="이전 빌드"
      aria-busy={state.loading || undefined}
      className="overseer-detail-section"
    >
      {state.error ? (
        <Alert.Root tone="warning">
          <Alert.Title level={4}>새 비교 결과를 불러오지 못했습니다.</Alert.Title>
          <Alert.Description>
            {state.error.message} 이전에 불러온 결과를 표시합니다.
          </Alert.Description>
          <Alert.Action>
            <Button onClick={onRetry} size="sm" variant="outline">
              다시 시도
            </Button>
          </Alert.Action>
        </Alert.Root>
      ) : null}
      {!related.matchAvailable ? (
        <p className="overseer-detail-empty-copy">
          비교에 필요한 저장소 또는 컨텍스트, Dockerfile 기록이 부족합니다.
        </p>
      ) : records.length === 0 ? (
        <p className="overseer-detail-empty-copy">
          {partial
            ? "현재 확인한 후보 중 일치하는 이전 빌드가 없습니다."
            : "일치하는 이전 빌드가 없습니다."}
        </p>
      ) : (
        <>
          <p className="city-text-supporting">
            저장소 또는 컨텍스트, Dockerfile, 대상, 플랫폼이 일치하는 빌드 {related.records.length}
            개
          </p>
          <DataTableRegion className="overseer-data-table-region" label="이전 빌드 표">
            <Table.Root aria-label="이전 빌드" className="overseer-table" size="sm">
              <Table.Caption className="overseer-table-caption">
                {buildId} 빌드와 저장된 입력이 일치하는 기록
              </Table.Caption>
              <Table.Header>
                <Table.Row>
                  <Table.Head>빌드 실행</Table.Head>
                  <Table.Head>상태</Table.Head>
                  <Table.Head>소요 시간</Table.Head>
                  <Table.Head>캐시 단계</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {records.map((record) => (
                  <Table.Row key={record.id}>
                    <Table.Cell className="overseer-table-column-wide">
                      <Link
                        className="overseer-detail-link"
                        to={buildDetailPath(record.id, instance, searchParams)}
                      >
                        <time dateTime={record.startedAt}>{formatDateTime(record.startedAt)}</time>
                      </Link>
                      <div className="city-text-caption">{record.name || record.id}</div>
                    </Table.Cell>
                    <Table.Cell>
                      <BuildStatusBadge status={record.status} />
                    </Table.Cell>
                    <Table.Cell>{formatBuildDuration(record)}</Table.Cell>
                    <Table.Cell>
                      {record.cachedSteps === undefined ? "—" : `${record.cachedSteps}개`}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </DataTableRegion>
          {totalPages > 1 ? (
            <div className="overseer-table-pagination">
              <span>
                {(displayPage - 1) * 5 + 1}–{Math.min(displayPage * 5, related.records.length)} /{" "}
                {related.records.length}개
              </span>
              <Pagination.Root
                density="compact"
                labels={{
                  next: "다음 페이지",
                  previous: "이전 페이지",
                  page: (page) => `${page}페이지`,
                }}
                page={displayPage}
                totalPages={totalPages}
                onPageChange={setPage}
              />
            </div>
          ) : null}
        </>
      )}
      {partial ? (
        <p className="city-text-supporting">
          이전 기록 {related.candidateCount}개 중 최근 {related.scannedCount}개를 비교한 결과입니다.
          {related.failedCount > 0 ? ` ${related.failedCount}개는 조회하지 못했습니다.` : ""}
        </p>
      ) : null}
    </section>
  );
}
