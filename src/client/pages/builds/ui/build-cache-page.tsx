import { Alert } from "@opnay/city-ds-react/alert";
import { Button } from "@opnay/city-ds-react/button";
import { DataList } from "@opnay/city-ds-react/data-list";
import { DataTableRegion } from "@opnay/city-ds-react/data-table-region";
import { EmptyState } from "@opnay/city-ds-react/empty-state";
import { FilterBar } from "@opnay/city-ds-react/filter-bar";
import { Pagination } from "@opnay/city-ds-react/pagination";
import { SearchInput } from "@opnay/city-ds-react/search-input";
import { Skeleton } from "@opnay/city-ds-react/skeleton";
import { Table } from "@opnay/city-ds-react/table";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import type { BuildCacheRecord, BuildCacheResponse } from "@contracts/builds.ts";
import { apiRequest } from "@/shared/api";
import { formatBytes } from "@/shared/lib/byte-size";
import { formatDateTime } from "@/shared/lib/date-time";
import { buildRequestFailure, type BuildRequestState } from "../model/build-history.ts";

const PAGE_SIZE = 20;
type SortField = "sizeBytes" | "lastUsedAt";
type Direction = "asc" | "desc";

function compareRecords(
  a: BuildCacheRecord,
  b: BuildCacheRecord,
  field: SortField,
  direction: Direction,
) {
  let difference: number;
  if (field === "lastUsedAt") {
    if (!a.lastUsedAt && !b.lastUsedAt) return a.id.localeCompare(b.id);
    if (!a.lastUsedAt) return 1;
    if (!b.lastUsedAt) return -1;
    difference = Date.parse(a.lastUsedAt) - Date.parse(b.lastUsedAt);
  } else {
    difference = a.sizeBytes - b.sizeBytes;
  }
  return (direction === "asc" ? difference : -difference) || a.id.localeCompare(b.id);
}

function CacheDetails({ record }: { record: BuildCacheRecord }) {
  return (
    <DataList.Root density="compact" orientation="horizontal">
      <DataList.Item>
        <DataList.Label>ID</DataList.Label>
        <DataList.Value>
          <code>{record.id}</code>
        </DataList.Value>
      </DataList.Item>
      <DataList.Item>
        <DataList.Label>유형</DataList.Label>
        <DataList.Value>{record.type || "—"}</DataList.Value>
      </DataList.Item>
      <DataList.Item>
        <DataList.Label>생성 시각</DataList.Label>
        <DataList.Value>
          {record.createdAt ? (
            <time dateTime={record.createdAt}>{formatDateTime(record.createdAt)}</time>
          ) : (
            "—"
          )}
        </DataList.Value>
      </DataList.Item>
      <DataList.Item>
        <DataList.Label>사용 횟수</DataList.Label>
        <DataList.Value>{record.usageCount.toLocaleString("ko-KR")}회</DataList.Value>
      </DataList.Item>
      <DataList.Item>
        <DataList.Label>저장 공간</DataList.Label>
        <DataList.Value>
          {record.shared ? "이미지 등 다른 리소스와 공유합니다." : "캐시 전용"}
        </DataList.Value>
      </DataList.Item>
    </DataList.Root>
  );
}

function CacheInventory({ cache, loading }: { cache: BuildCacheResponse; loading: boolean }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string>();
  const [sort, setSort] = useState<{ field: SortField; direction: Direction }>({
    field: "sizeBytes",
    direction: "desc",
  });
  const records = useMemo(() => {
    const term = query.trim().toLowerCase();
    return cache.records
      .filter(
        (record) =>
          record.description.toLowerCase().includes(term) || record.id.toLowerCase().includes(term),
      )
      .sort((a, b) => compareRecords(a, b, sort.field, sort.direction));
  }, [cache.records, query, sort]);
  const totalPages = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
  const displayPage = Math.min(page, totalPages);
  const start = (displayPage - 1) * PAGE_SIZE;

  function search(value: string) {
    setQuery(value);
    setPage(1);
    setExpanded(undefined);
  }
  function orderHeader(field: SortField, label: string) {
    const active = sort.field === field;
    const direction = active ? sort.direction : false;
    let next: Direction = field === "lastUsedAt" ? "asc" : "desc";
    if (active) next = sort.direction === "asc" ? "desc" : "asc";
    return (
      <Table.Head
        aria-sort={
          direction === "asc" ? "ascending" : direction === "desc" ? "descending" : undefined
        }
      >
        <Table.SortButton
          aria-label={`${label} 정렬`}
          direction={direction}
          onClick={() => {
            setSort({ field, direction: next });
            setExpanded(undefined);
            setPage(1);
          }}
        >
          {label}
        </Table.SortButton>
      </Table.Head>
    );
  }

  return (
    <>
      <section aria-label="캐시 사용량" className="overseer-detail-summary">
        <div>
          <span>전체 캐시 용량</span>
          <strong>{formatBytes(cache.totalBytes)}</strong>
        </div>
        <div>
          <span>회수 가능 용량</span>
          <strong>{formatBytes(cache.reclaimableBytes)}</strong>
        </div>
        <div>
          <span>캐시 항목</span>
          <strong>{cache.records.length.toLocaleString("ko-KR")}개</strong>
        </div>
      </section>
      <section className="overseer-panel" aria-label="캐시 목록" aria-busy={loading || undefined}>
        <div className="overseer-table-context">
          <FilterBar
            aria-label="빌드 캐시 필터"
            density="compact"
            className="overseer-build-filters"
          >
            <div className="overseer-build-search-filter">
              <SearchInput.Root size="sm" value={query} onValueChange={search}>
                <SearchInput.Group>
                  <SearchInput.Input
                    aria-label="캐시 설명 또는 ID 검색"
                    placeholder="설명 또는 ID 검색"
                  />
                  <SearchInput.Clear aria-label="검색어 지우기" />
                </SearchInput.Group>
              </SearchInput.Root>
            </div>
          </FilterBar>
        </div>
        <DataTableRegion className="overseer-data-table-region" label="빌드 캐시 표">
          <Table.Root
            aria-label="빌드 캐시"
            className="overseer-table overseer-cache-table"
            size="sm"
          >
            <Table.Caption className="overseer-table-caption">
              {cache.instance} 엔진의 {cache.builder} 빌더 캐시
            </Table.Caption>
            <Table.Header>
              <Table.Row>
                <Table.Head>캐시 항목</Table.Head>
                {orderHeader("sizeBytes", "크기")}
                {orderHeader("lastUsedAt", "마지막 사용")}
                <Table.Head>회수 가능</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {records.length === 0 && (
                <Table.StateRow colSpan={4}>
                  <EmptyState.Root density="compact" className="overseer-table-empty-state">
                    <EmptyState.Title level={2}>
                      {cache.records.length ? "검색 결과가 없습니다." : "빌드 캐시가 없습니다."}
                    </EmptyState.Title>
                  </EmptyState.Root>
                </Table.StateRow>
              )}
              {records.slice(start, start + PAGE_SIZE).map((record) => {
                const open = expanded === record.id;
                const toggle = () => setExpanded(open ? undefined : record.id);
                const detailId = `cache-details-${encodeURIComponent(record.id)}`;
                const Icon = open ? ChevronDown : ChevronRight;
                return (
                  <Fragment key={record.id}>
                    <Table.Row onClick={toggle} className="overseer-cache-row">
                      <Table.Cell>
                        <Button
                          className="overseer-cache-disclosure"
                          size="sm"
                          variant="ghost"
                          aria-expanded={open}
                          aria-controls={open ? detailId : undefined}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggle();
                          }}
                        >
                          <Icon aria-hidden="true" size={14} />
                          <span>{record.description || record.id.slice(0, 12)}</span>
                        </Button>
                      </Table.Cell>
                      <Table.Cell>{formatBytes(record.sizeBytes)}</Table.Cell>
                      <Table.Cell>
                        {record.lastUsedAt ? (
                          <time dateTime={record.lastUsedAt}>
                            {formatDateTime(record.lastUsedAt)}
                          </time>
                        ) : (
                          "—"
                        )}
                      </Table.Cell>
                      <Table.Cell>{record.reclaimable ? "가능" : "사용 중"}</Table.Cell>
                    </Table.Row>
                    {open && (
                      <Table.Row id={detailId}>
                        <Table.Cell colSpan={4} className="overseer-cache-details">
                          <CacheDetails record={record} />
                        </Table.Cell>
                      </Table.Row>
                    )}
                  </Fragment>
                );
              })}
            </Table.Body>
          </Table.Root>
        </DataTableRegion>
        {totalPages > 1 && (
          <div className="overseer-table-pagination">
            <span>
              {start + 1}–{Math.min(start + PAGE_SIZE, records.length)} / {records.length}개
            </span>
            <Pagination.Root
              page={displayPage}
              totalPages={totalPages}
              density="compact"
              labels={{
                navigation: "캐시 페이지",
                previous: "이전 페이지",
                next: "다음 페이지",
                page: (n) => `${n}페이지`,
              }}
              onPageChange={(next) => {
                setPage(next);
                setExpanded(undefined);
              }}
            />
          </div>
        )}
      </section>
    </>
  );
}

export function BuildCachePage({
  instance,
  refreshToken,
}: {
  instance: string;
  refreshToken: string;
}) {
  const [revision, setRevision] = useState(0);
  const [request, setRequest] = useState<BuildRequestState<BuildCacheResponse>>();
  const state = request?.key === instance ? request : undefined;
  useEffect(() => {
    const controller = new AbortController();
    if (!instance) {
      setRequest({
        key: instance,
        loading: false,
        error: { message: "활성 엔진을 확인할 수 없습니다." },
      });
      return;
    }
    setRequest((previous) => ({
      key: instance,
      loading: true,
      data: previous?.key === instance ? previous.data : undefined,
    }));
    void apiRequest<BuildCacheResponse>(`/build-cache?${new URLSearchParams({ instance })}`, {
      signal: controller.signal,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data.instance !== instance)
          throw new Error("응답한 캐시의 엔진이 현재 선택한 엔진과 다릅니다.");
        setRequest({ key: instance, data, loading: false });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setRequest((previous) => ({
          key: instance,
          data: previous?.key === instance ? previous.data : undefined,
          loading: false,
          error: buildRequestFailure(error, "캐시를 불러오지 못했습니다."),
        }));
      });
    return () => controller.abort();
  }, [instance, refreshToken, revision]);
  return (
    <article className="overseer-detail-page" aria-label="빌드 캐시 조회">
      {state?.error && (
        <Alert.Root tone={state.data ? "warning" : "destructive"}>
          <Alert.Title level={2}>
            {state.data ? "캐시를 새로 고치지 못했습니다." : "캐시를 불러오지 못했습니다."}
          </Alert.Title>
          <Alert.Description>
            {state.error.message}
            {state.data && " 이전에 불러온 결과를 표시합니다."}
          </Alert.Description>
          <Alert.Action>
            <Button size="sm" variant="outline" onClick={() => setRevision((value) => value + 1)}>
              다시 시도
            </Button>
          </Alert.Action>
        </Alert.Root>
      )}
      {state?.data ? (
        <CacheInventory key={instance} cache={state.data} loading={state.loading} />
      ) : (
        !state?.error && (
          <section aria-label="캐시 불러오는 중" className="overseer-detail-loading">
            <Skeleton />
            <Skeleton className="overseer-loading-table" />
          </section>
        )
      )}
    </article>
  );
}
