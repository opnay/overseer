import { describe, expect, it, vi } from "vitest";
import { readBuildCache } from "../src/server/modules/builds/index.ts";
import { LimaDockerRuntime } from "../src/server/infrastructure/lima/lima-docker-runtime.ts";
import type { CommandRunner } from "../src/server/infrastructure/process.ts";
import { MemoryRuntimeInstanceStore } from "../src/server/modules/instances/index.ts";

const record = {
  ID: "layer-a",
  InUse: false,
  Shared: true,
  Type: "regular",
  Size: 65539,
  UsageCount: 5,
  CreatedAt: "2026-11-01T11:12:13.123456789Z",
  LastUsedAt: "2026-11-03T13:15:17Z",
  Description: "[frontend 4/4] COPY . .",
  " Parents": ["previous"],
};

describe("default builder cache", () => {
  it("uses exact Engine bytes, counts reclaimable shared records, and preserves timestamps", () => {
    const busy = { ...record, ID: "busy", Size: 250, InUse: true, Shared: false, LastUsedAt: null };
    const snapshot = JSON.stringify({
      BuildCacheUsage: {
        Items: [record, busy],
        TotalSize: 65789,
        Reclaimable: 0,
      },
    });
    const cache = readBuildCache(snapshot);
    expect(cache.totalBytes).toBe(65789);
    expect(cache.reclaimableBytes).toBe(65539);
    expect(cache.records[0]).toEqual({
      id: "layer-a",
      reclaimable: true,
      shared: true,
      type: "regular",
      sizeBytes: 65539,
      usageCount: 5,
      createdAt: record.CreatedAt,
      lastUsedAt: record.LastUsedAt,
      description: record.Description,
      parents: ["previous"],
    });
    expect(cache.records[1]?.lastUsedAt).toBeUndefined();
    expect(readBuildCache(JSON.stringify({ BuildCache: [record, busy] }))).toEqual(cache);
  });

  it.each([{ BuildCache: [] }, { BuildCache: null }, { BuildCacheUsage: { Items: [] } }])(
    "represents an empty cache as zero",
    (snapshot) => {
      expect(readBuildCache(JSON.stringify(snapshot))).toEqual({
        records: [],
        totalBytes: 0,
        reclaimableBytes: 0,
      });
    },
  );

  it.each([
    "",
    "{}",
    '{"BuildCache":[{}]}',
    JSON.stringify({ BuildCache: [{ ...record, Size: "4kB" }] }),
  ])("does not turn invalid Engine data into an empty or partial cache", (output) => {
    expect(() => readBuildCache(output)).toThrow(
      expect.objectContaining({ code: "build_cache_unavailable" }),
    );
  });

  it("reads only the requested instance's default builder even if the active engine changes mid-read", async () => {
    const store = new MemoryRuntimeInstanceStore();
    store.setActiveInstanceName("first");
    const command = vi.fn<CommandRunner>(async (executable) => {
      if (executable === "limactl") {
        store.setActiveInstanceName("second");
        return { stdout: "first\tRunning\t/tmp/first\n", stderr: "" };
      }
      return { stdout: '{"BuildCache":[]}', stderr: "" };
    });
    const runtime = new LimaDockerRuntime(command, undefined, undefined, undefined, store);
    await expect(runtime.getBuildCache("first")).resolves.toMatchObject({
      instance: "first",
      builder: "default",
    });
    expect(command.mock.calls[1]?.[1].slice(-3)).toEqual([
      "--unix-socket",
      "/tmp/first/sock/docker.sock",
      "http://localhost/system/df?type=build-cache",
    ]);
    await expect(runtime.getBuildCache("first")).rejects.toMatchObject({
      code: "build_instance_changed",
    });
    expect(command).toHaveBeenCalledTimes(2);
  });

  it("distinguishes a stopped runtime from a successful empty collection", async () => {
    const command = vi.fn<CommandRunner>(async () => ({
      stdout: "overseer\tStopped\t/tmp/overseer\n",
      stderr: "",
    }));
    const runtime = new LimaDockerRuntime(command);
    await expect(runtime.getBuildCache("overseer")).rejects.toMatchObject({
      code: "runtime_unavailable",
    });
    expect(command).toHaveBeenCalledTimes(1);
  });
});
