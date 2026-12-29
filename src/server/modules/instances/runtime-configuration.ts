import type {
  CreateRuntimeInstanceInput,
  DeleteRuntimeInstanceInput,
  DockerEngineConfiguration,
  LimaArch,
  LimaMountType,
  LimaVmType,
  RecreateDockerEngineInput,
  UpdateRuntimeInstanceInput,
} from "../../../shared/contracts.ts";
import { isRuntimeInstanceName } from "../../../shared/validation.ts";
import { ExpectedError } from "../../core/errors.ts";

export const NATIVE_LIMA_ARCH = process.arch === "arm64" ? "aarch64" : "x86_64";
const MIN_DISK_GIB = 10;
const LIMA_MOUNT_TYPES = ["auto", "reverse-sshfs", "9p", "virtiofs"] as const;
const LIMA_ARCHS = ["auto", "aarch64", "x86_64"] as const;

function record(value: unknown, message: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ExpectedError("invalid_runtime_configuration", message, 400);
  }
  return value as Record<string, unknown>;
}

function positiveInteger(value: unknown, label: string, minimum = 1): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum) {
    throw new ExpectedError(
      "invalid_runtime_configuration",
      `${label}은 ${minimum} 이상의 정수여야 합니다.`,
      400,
    );
  }
  return value;
}

function parseOptionalLimaValue<T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string,
): T | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new ExpectedError(
      "invalid_runtime_configuration",
      `${label} 값이 올바르지 않습니다.`,
      400,
    );
  }
  return value as T;
}

function parseOptionalRosetta(value: unknown): boolean | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "boolean") {
    throw new ExpectedError(
      "invalid_runtime_configuration",
      "Rosetta는 참 또는 거짓이어야 합니다.",
      400,
    );
  }
  return value;
}

function parseOptionalVmType(value: unknown): LimaVmType | undefined {
  if (value === undefined) return undefined;
  if (value !== "vz" && value !== "qemu") {
    throw new ExpectedError(
      "invalid_runtime_configuration",
      "VM 드라이버는 VZ 또는 QEMU여야 합니다.",
      400,
    );
  }
  return value;
}

export function requireVmFeatureCompatibility(
  vmType: LimaVmType,
  configuration: { arch?: LimaArch; mountType?: LimaMountType; rosetta?: boolean },
): void {
  if (vmType === "vz" && configuration.mountType === "9p") {
    throw new ExpectedError(
      "runtime_feature_unsupported",
      "9p 마운트는 QEMU 드라이버에서만 사용할 수 있습니다.",
      409,
    );
  }
  if (
    vmType === "vz" &&
    configuration.arch &&
    configuration.arch !== "auto" &&
    configuration.arch !== NATIVE_LIMA_ARCH
  ) {
    throw new ExpectedError(
      "runtime_feature_unsupported",
      "VZ 드라이버는 호스트와 같은 아키텍처만 사용할 수 있습니다.",
      409,
    );
  }
  if (configuration.rosetta === true && vmType !== "vz") {
    throw new ExpectedError(
      "runtime_feature_unsupported",
      "Rosetta는 VZ 드라이버에서만 사용할 수 있습니다.",
      409,
    );
  }
  if (configuration.mountType === "virtiofs" && vmType !== "vz") {
    throw new ExpectedError(
      "runtime_feature_unsupported",
      "virtiofs 마운트는 VZ 드라이버에서만 사용할 수 있습니다.",
      409,
    );
  }
}

export function parseDockerEngineConfiguration(value: unknown): DockerEngineConfiguration {
  const input = record(value, "Docker Engine 설정을 확인하십시오.");
  if (input.provider !== "lima") {
    throw new ExpectedError(
      "invalid_runtime_configuration",
      "실행 환경은 Lima VM만 선택할 수 있습니다.",
      400,
    );
  }
  if (input.vmType !== "vz" && input.vmType !== "qemu") {
    throw new ExpectedError(
      "invalid_runtime_configuration",
      "VM 드라이버는 VZ 또는 QEMU여야 합니다.",
      400,
    );
  }
  const mountType = parseOptionalLimaValue(input.mountType, LIMA_MOUNT_TYPES, "마운트 타입");
  const rosetta = parseOptionalRosetta(input.rosetta);
  const arch = parseOptionalLimaValue(input.arch, LIMA_ARCHS, "아키텍처");
  requireVmFeatureCompatibility(input.vmType, { arch, mountType, rosetta });
  return {
    arch,
    cpus: positiveInteger(input.cpus, "CPU"),
    diskGiB: positiveInteger(input.diskGiB, "디스크", MIN_DISK_GIB),
    memoryGiB: positiveInteger(input.memoryGiB, "메모리"),
    mountType,
    provider: input.provider,
    rosetta,
    vmType: input.vmType,
  };
}

export function parseRuntimeStartInput(value: unknown): DockerEngineConfiguration {
  const input = record(value, "Docker Engine 생성 요청을 확인하십시오.");
  return parseDockerEngineConfiguration(input.configuration);
}

export function parseCreateRuntimeInstanceInput(value: unknown): CreateRuntimeInstanceInput {
  const input = record(value, "Lima 인스턴스 생성 요청을 확인하십시오.");
  if (typeof input.name !== "string" || !isRuntimeInstanceName(input.name)) {
    throw new ExpectedError(
      "invalid_runtime_instance_name",
      "인스턴스 이름은 소문자·숫자로 시작하고 소문자·숫자·점·밑줄·하이픈만 사용할 수 있습니다.",
      400,
    );
  }
  return {
    configuration: parseDockerEngineConfiguration(input.configuration),
    name: input.name,
  };
}

export function parseUpdateRuntimeInstanceInput(value: unknown): UpdateRuntimeInstanceInput {
  const input = record(value, "Lima 인스턴스 수정 요청을 확인하십시오.");
  const configuration = record(input.configuration, "VM 리소스 설정을 확인하십시오.");
  return {
    configuration: {
      cpus: positiveInteger(configuration.cpus, "CPU"),
      diskGiB: positiveInteger(configuration.diskGiB, "디스크", MIN_DISK_GIB),
      memoryGiB: positiveInteger(configuration.memoryGiB, "메모리"),
      rosetta: parseOptionalRosetta(configuration.rosetta),
      vmType: parseOptionalVmType(configuration.vmType),
    },
  };
}

export function parseDeleteRuntimeInstanceInput(
  value: unknown,
  name: string,
): DeleteRuntimeInstanceInput {
  const input = record(value, "Lima 인스턴스 삭제 요청을 확인하십시오.");
  if (input.confirmation !== name) {
    throw new ExpectedError(
      "runtime_confirmation_mismatch",
      `삭제하려면 인스턴스 이름을 정확히 입력하십시오: ${name}`,
      400,
    );
  }
  return { confirmation: name };
}

export function requireRuntimeInstanceName(value: string): string {
  if (!isRuntimeInstanceName(value)) {
    throw new ExpectedError(
      "invalid_runtime_instance_name",
      "유효하지 않은 Lima 인스턴스 이름입니다.",
      400,
    );
  }
  return value;
}

export function parseRecreateDockerEngineInput(value: unknown): RecreateDockerEngineInput {
  const input = record(value, "Docker Engine 재생성 요청을 확인하십시오.");
  if (input.confirmation !== "overseer") {
    throw new ExpectedError(
      "runtime_confirmation_mismatch",
      "재생성하려면 overseer를 정확히 입력하십시오.",
      400,
    );
  }
  return {
    configuration: parseDockerEngineConfiguration(input.configuration),
    confirmation: input.confirmation,
  };
}
