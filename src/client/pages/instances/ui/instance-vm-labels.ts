import type { LimaArch, LimaMountType } from "@contracts/contracts.ts";

export function archLabel(arch: LimaArch | undefined): string {
  if (!arch || arch === "auto") return "자동 (호스트 기본값)";
  return arch;
}

export function mountTypeLabel(mountType: LimaMountType | undefined): string {
  if (!mountType || mountType === "auto") return "자동 (Lima 기본값)";
  return mountType;
}
