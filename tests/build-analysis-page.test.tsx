import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  BuildDetailResponse,
  BuildStep,
  BuildStepsResponse,
  RelatedBuildsResponse,
} from "../src/shared/builds.ts";
import { RelatedBuildsSection } from "../src/client/pages/builds/ui/related-builds-section.tsx";
import { BuildsWorkspace } from "../src/client/pages/builds/index.ts";

const INSTANCE = "engine-a";

function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    headers: { "content-type": "application/json" },
    status,
  });
}

function installFetch(handler: (url: URL, init?: RequestInit) => Response | Promise<Response>) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
    Promise.resolve(handler(new URL(String(input), "http://overseer.local"), init)),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function requestUrls(fetchMock: ReturnType<typeof installFetch>): URL[] {
  return fetchMock.mock.calls.map(([input]) => new URL(String(input), "http://overseer.local"));
}

function buildDetail(id: string, status: "failed" | "succeeded" = "failed"): BuildDetailResponse {
  return {
    build: {
      context: "/repo",
      dockerfile: "Dockerfile",
      durationMs: 4_000,
      error: status === "failed" ? "build failed" : undefined,
      id,
      materials: [],
      name: id,
      outputs: [],
      platforms: ["linux/arm64"],
      repository: "https://example.test/repo",
      startedAt: "2026-11-11T00:00:00.000Z",
      status,
      target: "release",
    },
    instance: INSTANCE,
  };
}

function step(id: string, fields: Partial<BuildStep> = {}): BuildStep {
  return {
    cached: false,
    id,
    log: "",
    logTruncated: false,
    name: id,
    status: "succeeded",
    ...fields,
  };
}

function stepsResponse(buildId: string, steps: BuildStep[]): BuildStepsResponse {
  return { buildId, instance: INSTANCE, steps };
}

function LocationOutput() {
  const location = useLocation();
  return (
    <output data-testid="location">
      {location.pathname}
      {location.search}
    </output>
  );
}

function TestRoutes() {
  const navigate = useNavigate();
  return (
    <>
      <LocationOutput />
      <button onClick={() => navigate(`/builds/second?instance=${INSTANCE}`)} type="button">
        test-route-second
      </button>
      <button
        onClick={() => navigate(`/builds/other?instance=${INSTANCE}&section=related`)}
        type="button"
      >
        test-route-related
      </button>
      <Routes>
        <Route
          element={<BuildsWorkspace instance={INSTANCE} refreshToken="0" />}
          path="/builds/:id"
        />
      </Routes>
    </>
  );
}

function testApp(initialEntry: string) {
  return (
    <MemoryRouter initialEntries={[initialEntry]}>
      <TestRoutes />
    </MemoryRouter>
  );
}

function deferred<Value>() {
  let resolve!: (value: Value) => void;
  const promise = new Promise<Value>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("build analysis detail sections", () => {
  it("offers retained plain logs when the structured output exceeds the command limit", async () => {
    const user = userEvent.setup();
    installFetch((url) => {
      if (url.pathname.endsWith("/steps"))
        return jsonResponse(
          {
            error: {
              code: "build_steps_too_large",
              message: "단계 기록이 조회 용량을 초과했습니다.",
            },
          },
          413,
        );
      if (url.pathname.endsWith("/logs"))
        return jsonResponse({
          instance: INSTANCE,
          logs: { text: "retained prefix\n[로그 길이 제한으로 나머지 내용이 생략되었습니다.]" },
        });
      return jsonResponse(buildDetail("large"));
    });
    render(testApp(`/builds/large?instance=${INSTANCE}&section=analysis`));
    await user.click(await screen.findByRole("button", { name: "보관 로그 보기" }));
    expect(await screen.findByText(/retained prefix/)).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("section=logs");
  });
  it("loads steps lazily, jumps from the overview failure, and shows output, cache, and unknown duration", async () => {
    const user = userEvent.setup();
    const failed = step("failed-step", {
      error: "compiler returned exit 1",
      log: "line one\nline two",
      logTruncated: true,
      status: "failed",
    });
    const cached = step("cached-step", { cached: true, durationMs: 350, log: "cache output" });
    const fetchMock = installFetch((url) => {
      if (url.pathname === "/api/builds/build-a") return jsonResponse(buildDetail("build-a"));
      if (url.pathname === "/api/builds/build-a/steps") {
        return jsonResponse(
          stepsResponse("build-a", [cached, failed, step("zero-step", { durationMs: 0 })]),
        );
      }
      throw new Error(`unexpected request: ${url.pathname}`);
    });

    render(testApp("/builds/build-a?instance=engine-a"));
    expect(await screen.findByText("build failed")).toBeInTheDocument();
    expect(requestUrls(fetchMock).some((url) => url.pathname.endsWith("/steps"))).toBe(false);

    await user.click(screen.getByRole("button", { name: "실패 단계 확인" }));
    expect(await screen.findByText("실패 1개")).toBeInTheDocument();
    const stepRequest = await waitFor(() => {
      const request = requestUrls(fetchMock).find((url) => url.pathname.endsWith("/steps"));
      expect(request).toBeDefined();
      return request as URL;
    });
    expect(stepRequest.searchParams.get("instance")).toBe(INSTANCE);

    await user.click(screen.getByRole("button", { name: "실패 단계로 이동" }));
    expect(await screen.findByText("compiler returned exit 1")).toBeInTheDocument();
    expect(
      screen.getByLabelText("failed-step 단계 출력").querySelector("pre code")?.textContent,
    ).toBe("line one\nline two");
    expect(screen.getByText("표시 길이 제한으로 출력의 일부만 보여줍니다.")).toBeInTheDocument();
    const failedTrigger = screen.getByRole("button", { name: "failed-step 출력 접기" });
    expect(failedTrigger).toContainElement(screen.getByText("failed-step"));
    await user.click(screen.getByText("failed-step"));
    expect(screen.queryByLabelText("failed-step 단계 출력")).not.toBeInTheDocument();
    failedTrigger.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByLabelText("failed-step 단계 출력")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "실패 단계로 이동" }));
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
    const cachedItem = within(screen.getByRole("listitem", { name: "cached-step" }));
    expect(cachedItem.getByRole("img", { name: "캐시 성공" }).style.color).toBe(
      "var(--city-color-muted-foreground)",
    );
    expect(cachedItem.queryByText("캐시")).not.toBeInTheDocument();
    const zeroItem = within(screen.getByRole("listitem", { name: "zero-step" }));
    expect(zeroItem.getByRole("img", { name: "성공" }).style.color).toBe(
      "var(--city-color-success)",
    );
    expect(zeroItem.queryByText("성공")).not.toBeInTheDocument();
    expect(zeroItem.queryByText("0초")).not.toBeInTheDocument();
    expect(zeroItem.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText("이 단계의 출력이 없습니다.")).not.toBeInTheDocument();
    expect(screen.getByRole("listitem", { name: "cached-step" })).toHaveTextContent("350ms");
    expect(screen.getByRole("listitem", { name: "failed-step" })).toHaveTextContent("—");
    expect(screen.getByRole("listitem", { name: "failed-step" })).toHaveFocus();
    await user.click(screen.getByRole("combobox", { name: "그래프 방향" }));
    await user.click(await screen.findByRole("option", { name: "의존 역순" }));
    expect(
      screen
        .getAllByRole("listitem")
        .filter((item) => item.id.startsWith("build-step-"))
        .map((item) => item.id),
    ).toEqual(["build-step-zero-step", "build-step-failed-step", "build-step-cached-step"]);
    await user.click(screen.getByRole("radio", { name: "소요 시간" }));
    expect(screen.getByRole("radio", { name: "소요 시간" })).toBeChecked();
    expect(screen.queryByRole("combobox", { name: "그래프 방향" })).not.toBeInTheDocument();
    expect(
      screen.getByRole("meter", { name: "cached-step 단계 상대 소요 시간" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("combobox", { name: "단계 필터" }));
    await user.click(await screen.findByRole("option", { name: "캐시 단계" }));
    expect(screen.getByRole("listitem", { name: /cached-step/ })).toBeInTheDocument();
    expect(screen.queryByRole("listitem", { name: /failed-step/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "의존 그래프" }));
    expect(screen.getByRole("combobox", { name: "그래프 방향" })).toHaveTextContent("의존 역순");
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
  });

  it("shows prior builds and preserves instance plus list filters in their links", async () => {
    const user = userEvent.setup();
    const related: RelatedBuildsResponse = {
      buildId: "build-a",
      candidateCount: 5,
      failedCount: 1,
      instance: INSTANCE,
      limited: true,
      matchAvailable: true,
      records: [
        {
          cachedSteps: 4,
          completedAt: "2026-11-10T00:00:05.000Z",
          durationMs: 5_000,
          id: "build-old",
          name: "previous release",
          startedAt: "2026-11-10T00:00:00.000Z",
          status: "succeeded",
        },
      ],
      scannedCount: 3,
    };
    const fetchMock = installFetch((url) => {
      if (url.pathname === "/api/builds/build-a") return jsonResponse(buildDetail("build-a"));
      if (url.pathname === "/api/builds/build-a/related") return jsonResponse(related);
      if (url.pathname === "/api/builds/build-old") {
        return jsonResponse(buildDetail("build-old", "succeeded"));
      }
      throw new Error(`unexpected request: ${url.pathname}`);
    });

    render(
      testApp(
        "/builds/build-a?instance=engine-a&filter%5Bname%5D=release&filter%5Bstatus%5D=failed&page=3",
      ),
    );

    const previousBuilds = await screen.findByRole("link", { name: "이전 빌드" });
    expect(requestUrls(fetchMock).some((url) => url.pathname.endsWith("/related"))).toBe(false);
    await user.click(previousBuilds);
    expect(screen.getByTestId("location")).toHaveTextContent("section=related");
    const previousRow = (await screen.findByText("previous release")).closest("tr")!;
    const runLink = within(previousRow).getByRole("link");
    expect(runLink.querySelector("time")).toHaveAttribute("datetime", "2026-11-10T00:00:00.000Z");
    expect(screen.getByText(/이전 기록 5개 중 최근 3개를 비교한 결과/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "이전 빌드" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "일부 후보만 확인했습니다." }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("4개")).toBeInTheDocument();
    const relatedRequest = requestUrls(fetchMock).find((url) => url.pathname.endsWith("/related"));
    expect(relatedRequest?.searchParams.get("instance")).toBe(INSTANCE);

    await user.click(runLink);
    await waitFor(() => {
      const location = new URL(
        screen.getByTestId("location").textContent ?? "",
        "http://overseer.local",
      );
      expect(location.pathname).toBe("/builds/build-old");
      expect(location.searchParams.get("instance")).toBe(INSTANCE);
      expect(location.searchParams.get("filter[name]")).toBe("release");
      expect(location.searchParams.get("filter[status]")).toBe("failed");
      expect(location.searchParams.get("page")).toBe("3");
    });
  });

  it("distinguishes unavailable comparison inputs from an empty matching history", async () => {
    const user = userEvent.setup();
    const fetchMock = installFetch((url) => {
      if (url.pathname === "/api/builds/build-a") return jsonResponse(buildDetail("build-a"));
      if (url.pathname === "/api/builds/other")
        return jsonResponse(buildDetail("other", "succeeded"));
      if (url.pathname === "/api/builds/build-a/related") {
        return jsonResponse({
          buildId: "build-a",
          candidateCount: 0,
          failedCount: 0,
          instance: INSTANCE,
          limited: false,
          matchAvailable: false,
          records: [],
          scannedCount: 0,
        } satisfies RelatedBuildsResponse);
      }
      if (url.pathname === "/api/builds/other/related") {
        return jsonResponse({
          buildId: "other",
          candidateCount: 0,
          failedCount: 0,
          instance: INSTANCE,
          limited: false,
          matchAvailable: true,
          records: [],
          scannedCount: 0,
        } satisfies RelatedBuildsResponse);
      }
      throw new Error(`unexpected request: ${url.pathname}`);
    });

    render(testApp("/builds/build-a?instance=engine-a&section=related"));
    expect(await screen.findByText(/비교에 필요한 .*기록이 부족합니다/)).toBeInTheDocument();
    expect(screen.queryByText("일치하는 이전 빌드가 없습니다.")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "test-route-related" }));
    expect(await screen.findByText("일치하는 이전 빌드가 없습니다.")).toBeInTheDocument();
    expect(screen.queryByText(/비교에 필요한 .*기록이 부족합니다/)).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalled();
  });

  it("ignores a late step response after the selected build changes", async () => {
    const user = userEvent.setup();
    const staleResponse = deferred<Response>();
    let firstStepRequest = true;
    const fetchMock = installFetch((url) => {
      if (url.pathname === "/api/builds/first") return jsonResponse(buildDetail("first"));
      if (url.pathname === "/api/builds/second") return jsonResponse(buildDetail("second"));
      if (url.pathname === "/api/builds/first/steps" && firstStepRequest) {
        firstStepRequest = false;
        return staleResponse.promise;
      }
      if (url.pathname === "/api/builds/second/steps") {
        return jsonResponse(
          stepsResponse("second", [step("current-step", { log: "current output" })]),
        );
      }
      throw new Error(`unexpected request: ${url.pathname}`);
    });

    render(testApp("/builds/first?instance=engine-a"));
    await screen.findByText("first");
    await user.click(screen.getByRole("link", { name: "단계·분석" }));
    await waitFor(() =>
      expect(requestUrls(fetchMock).some((url) => url.pathname === "/api/builds/first/steps")).toBe(
        true,
      ),
    );

    await user.click(screen.getByRole("button", { name: "test-route-second" }));
    await screen.findByText("second");
    await user.click(screen.getByRole("link", { name: "단계·분석" }));
    expect(await screen.findByRole("listitem", { name: /current-step/ })).toBeInTheDocument();

    staleResponse.resolve(
      jsonResponse(stepsResponse("first", [step("stale-step", { log: "stale output" })])),
    );
    await waitFor(() => expect(screen.queryByText("stale-step")).not.toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "current-step 출력 펼치기" }));
    expect(
      screen.getByLabelText("current-step 단계 출력").querySelector("pre code"),
    ).toHaveTextContent("current output");
  });
});

it("paginates previous builds in groups of five", async () => {
  const user = userEvent.setup();
  const data: RelatedBuildsResponse = {
    buildId: "current",
    instance: INSTANCE,
    candidateCount: 6,
    scannedCount: 6,
    failedCount: 0,
    limited: false,
    matchAvailable: true,
    records: Array.from({ length: 6 }, (_, i) => ({
      id: `old-${i}`,
      name: `previous-${i}`,
      status: "succeeded",
      startedAt: "2026-11-10T00:00:00Z",
    })),
  };
  render(
    <MemoryRouter>
      <RelatedBuildsSection
        buildId="current"
        instance={INSTANCE}
        onRetry={() => {}}
        searchParams={new URLSearchParams()}
        state={{ key: "test", data, loading: false }}
      />
    </MemoryRouter>,
  );
  expect(screen.getByText("previous-0")).toBeInTheDocument();
  expect(screen.queryByText("previous-5")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "다음 페이지" }));
  expect(screen.getByText("previous-5")).toBeInTheDocument();
  expect(screen.queryByText("previous-0")).not.toBeInTheDocument();
});
