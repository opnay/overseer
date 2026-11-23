import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { BuildCachePage } from "../src/client/pages/builds/index.ts";
import type { BuildCacheRecord, BuildCacheResponse } from "../src/shared/builds.ts";

function record(id: string, override: Partial<BuildCacheRecord> = {}): BuildCacheRecord {
  return {
    id,
    description: `COPY ${id}`,
    type: "regular",
    sizeBytes: 100,
    usageCount: 2,
    parents: [],
    reclaimable: true,
    shared: false,
    ...override,
  };
}

function snapshot(records: BuildCacheRecord[], instance = "engine-a"): BuildCacheResponse {
  return { instance, builder: "default", records, totalBytes: 30000, reclaimableBytes: 20000 };
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => vi.unstubAllGlobals());

it("shows builder-wide totals, sorts by size and last use, filters by description or ID, and expands a shared record", async () => {
  const user = userEvent.setup();
  const data = snapshot([
    record("old", { lastUsedAt: "2026-08-01T00:00:00Z", shared: true }),
    record("large", {
      lastUsedAt: "2026-11-01T00:00:00Z",
      sizeBytes: 1000,
      description: "RUN pnpm",
    }),
    record("no-date", { description: "" }),
  ]);
  const fetch = vi.fn().mockResolvedValue(json(data));
  vi.stubGlobal("fetch", fetch);
  render(<BuildCachePage instance="engine-a" refreshToken="1" />);
  const table = await screen.findByRole("table", { name: "빌드 캐시" });
  expect(fetch.mock.calls[0]?.[0]).toBe("/api/build-cache?instance=engine-a");
  expect(within(table).getAllByRole("row")[1]).toHaveTextContent("RUN pnpm");
  await user.click(screen.getByRole("button", { name: "마지막 사용 정렬" }));
  expect(within(table).getAllByRole("row")[1]).toHaveTextContent("COPY old");
  expect(within(table).getAllByRole("row").at(-1)).toHaveTextContent("no-date");
  const trigger = screen.getByRole("button", { name: "COPY old" });
  trigger.focus();
  await user.keyboard("{Enter}");
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText("이미지 등 다른 리소스와 공유합니다.")).toBeInTheDocument();
  const search = screen.getByLabelText("캐시 설명 또는 ID 검색");
  await user.type(search, "LARGE");
  expect(screen.getByRole("button", { name: "RUN pnpm" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "COPY old" })).not.toBeInTheDocument();
  expect(screen.getByText("30 KB")).toBeInTheDocument();
  expect(screen.getByText("20 KB")).toBeInTheDocument();
  expect(screen.getByText("3개")).toBeInTheDocument();
  await user.clear(search);
  await user.type(search, "RUN");
  expect(within(table).getAllByRole("row")).toHaveLength(2);
  await user.type(search, "-missing");
  expect(screen.getByText("검색 결과가 없습니다.")).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("paginates a snapshot and starts searches on the first page", async () => {
  const user = userEvent.setup();
  const data = snapshot(
    Array.from({ length: 22 }, (_, i) => record("cache-" + i, { sizeBytes: 100 - i })),
  );
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(data)));
  render(<BuildCachePage instance="engine-a" refreshToken="1" />);
  await user.click(await screen.findByRole("button", { name: "다음 페이지" }));
  expect(screen.getByRole("button", { name: "COPY cache-21" })).toBeInTheDocument();
  await user.type(screen.getByLabelText("캐시 설명 또는 ID 검색"), "cache-0");
  expect(screen.getByRole("button", { name: "COPY cache-0" })).toBeInTheDocument();
});

it("distinguishes an unavailable engine from empty cache and ignores a late previous-engine refresh", async () => {
  const user = userEvent.setup();
  let complete: (response: Response) => void = () => {};
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(json(snapshot([record("first")])))
    .mockImplementationOnce(
      () =>
        new Promise<Response>((r) => {
          complete = r;
        }),
    )
    .mockResolvedValueOnce(
      json({ error: { code: "runtime_unavailable", message: "엔진 연결 실패" } }, 503),
    )
    .mockResolvedValueOnce(json(snapshot([], "engine-b")));
  vi.stubGlobal("fetch", fetch);
  const view = render(<BuildCachePage instance="engine-a" refreshToken="1" />);
  await screen.findByRole("button", { name: "COPY first" });
  view.rerender(<BuildCachePage instance="engine-a" refreshToken="2" />);
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  view.rerender(<BuildCachePage instance="engine-b" refreshToken="2" />);
  expect(screen.queryByText("COPY first")).not.toBeInTheDocument();
  expect(await screen.findByText("엔진 연결 실패")).toBeInTheDocument();
  expect(screen.queryByText("빌드 캐시가 없습니다.")).not.toBeInTheDocument();
  complete(json(snapshot([record("stale")])));
  await user.click(screen.getByRole("button", { name: "다시 시도" }));
  expect(await screen.findByText("빌드 캐시가 없습니다.")).toBeInTheDocument();
  expect(screen.queryByText("COPY stale")).not.toBeInTheDocument();
});
