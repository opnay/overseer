import type {
  DockerEngineConfigurationSnapshot,
  LimaArch,
  LimaMountType,
  LimaVmType,
} from "@contracts/contracts.ts";

export function supportsMount(vmType: LimaVmType, mountType?: LimaMountType) {
  return vmType === "vz" ? mountType !== "9p" : mountType !== "virtiofs";
}

export function isForeignArch(snapshot?: DockerEngineConfigurationSnapshot, arch?: LimaArch) {
  return Boolean(arch && arch !== "auto" && snapshot?.nativeArch && arch !== snapshot.nativeArch);
}

export function isQemuMissing(snapshot?: DockerEngineConfigurationSnapshot, arch?: LimaArch) {
  if (isForeignArch(snapshot, arch)) {
    return snapshot?.archs?.some((option) => option.value === arch && !option.available);
  }
  return snapshot?.vmTypes.some((option) => option.value === "qemu" && !option.available);
}
