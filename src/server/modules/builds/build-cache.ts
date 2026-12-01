import type { BuildCacheRecord, BuildCacheResponse } from "../../../shared/builds.ts";
import { ExpectedError } from "../../core/errors.ts";

export function buildCacheUnavailable(): ExpectedError {
  return new ExpectedError(
    "build_cache_unavailable",
    "빌드 캐시 사용량을 조회하지 못했습니다.",
    503,
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function nonnegativeInteger(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw buildCacheUnavailable();
  return value;
}

function optionalDate(value: unknown): string | undefined {
  if (value == null || value === "" || value === "0001-01-01T00:00:00Z") return undefined;
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value)))
    throw buildCacheUnavailable();
  return value;
}

function cacheRecord(row: unknown): BuildCacheRecord {
  if (
    !isObject(row) ||
    typeof row.ID !== "string" ||
    !row.ID ||
    typeof row.InUse !== "boolean" ||
    typeof row.Shared !== "boolean"
  )
    throw buildCacheUnavailable();

  // Engine versions use both "Parents" and the historical JSON key " Parents".
  const parents = row.Parents ?? row[" Parents"] ?? (row.Parent ? [row.Parent] : []);
  if (!Array.isArray(parents) || !parents.every((id): id is string => typeof id === "string")) {
    throw buildCacheUnavailable();
  }
  return {
    id: row.ID,
    description: typeof row.Description === "string" ? row.Description : "",
    type: typeof row.Type === "string" ? row.Type : "",
    sizeBytes: nonnegativeInteger(row.Size),
    reclaimable: !row.InUse,
    shared: row.Shared,
    createdAt: optionalDate(row.CreatedAt),
    lastUsedAt: optionalDate(row.LastUsedAt),
    usageCount: nonnegativeInteger(row.UsageCount),
    parents,
  };
}

export function readBuildCache(
  stdout: string,
): Pick<BuildCacheResponse, "records" | "totalBytes" | "reclaimableBytes"> {
  let snapshot: unknown;
  try {
    snapshot = JSON.parse(stdout);
  } catch {
    throw buildCacheUnavailable();
  }
  if (!isObject(snapshot)) throw buildCacheUnavailable();
  const rows =
    isObject(snapshot.BuildCacheUsage) && "Items" in snapshot.BuildCacheUsage
      ? snapshot.BuildCacheUsage.Items
      : snapshot.BuildCache;
  if (rows !== null && !Array.isArray(rows)) throw buildCacheUnavailable();

  const records = (rows ?? []).map(cacheRecord);
  let totalBytes = 0;
  let reclaimableBytes = 0;
  // Match Buildx du: shared, unused records count as reclaimable build cache.
  for (const record of records) {
    totalBytes += record.sizeBytes;
    if (record.reclaimable) reclaimableBytes += record.sizeBytes;
  }
  return {
    records,
    totalBytes: nonnegativeInteger(totalBytes),
    reclaimableBytes: nonnegativeInteger(reclaimableBytes),
  };
}
