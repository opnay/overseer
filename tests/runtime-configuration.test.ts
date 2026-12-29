import { describe, expect, it } from "vitest";
import {
  parseCreateRuntimeInstanceInput,
  parseUpdateRuntimeInstanceInput,
} from "../src/server/modules/instances/index.ts";

const nativeArch = process.arch === "arm64" ? "aarch64" : "x86_64";
describe("runtime instance configuration parsing", () => {
  it("accepts rosetta, mount type, and architecture on creation", () => {
    const input = parseCreateRuntimeInstanceInput({
      configuration: {
        arch: nativeArch,
        cpus: 4,
        diskGiB: 100,
        memoryGiB: 4,
        mountType: "virtiofs",
        provider: "lima",
        rosetta: true,
        vmType: "vz",
      },
      name: "dev",
    });
    expect(input.configuration).toMatchObject({
      arch: nativeArch,
      mountType: "virtiofs",
      rosetta: true,
    });
  });

  it.each([{ mountType: "9p" }, { arch: nativeArch === "aarch64" ? "x86_64" : "aarch64" }])(
    "rejects incompatible VZ configuration %o",
    (option) => {
      expect(() =>
        parseCreateRuntimeInstanceInput({
          name: "dev",
          configuration: {
            cpus: 4,
            diskGiB: 100,
            memoryGiB: 4,
            provider: "lima",
            vmType: "vz",
            ...option,
          },
        }),
      ).toThrow("드라이버");
    },
  );

  it("rejects Rosetta on a QEMU instance", () => {
    expect(() =>
      parseCreateRuntimeInstanceInput({
        configuration: {
          cpus: 4,
          diskGiB: 100,
          memoryGiB: 4,
          provider: "lima",
          rosetta: true,
          vmType: "qemu",
        },
        name: "dev",
      }),
    ).toThrow("VZ 드라이버");
  });

  it("rejects virtiofs on a QEMU instance", () => {
    expect(() =>
      parseCreateRuntimeInstanceInput({
        configuration: {
          cpus: 4,
          diskGiB: 100,
          memoryGiB: 4,
          mountType: "virtiofs",
          provider: "lima",
          vmType: "qemu",
        },
        name: "dev",
      }),
    ).toThrow("VZ 드라이버");
  });

  it("rejects unknown mount type and architecture", () => {
    expect(() =>
      parseCreateRuntimeInstanceInput({
        configuration: {
          cpus: 4,
          diskGiB: 100,
          memoryGiB: 4,
          mountType: "nfs",
          provider: "lima",
          vmType: "vz",
        },
        name: "dev",
      }),
    ).toThrow("마운트 타입");
    expect(() =>
      parseCreateRuntimeInstanceInput({
        configuration: {
          arch: "riscv",
          cpus: 4,
          diskGiB: 100,
          memoryGiB: 4,
          provider: "lima",
          vmType: "vz",
        },
        name: "dev",
      }),
    ).toThrow("아키텍처");
  });

  it("parses optional Rosetta on update", () => {
    const input = parseUpdateRuntimeInstanceInput({
      configuration: { cpus: 6, diskGiB: 120, memoryGiB: 8, rosetta: false },
    });
    expect(input.configuration.rosetta).toBe(false);
  });

  it("parses optional VM driver on update", () => {
    const input = parseUpdateRuntimeInstanceInput({
      configuration: { cpus: 6, diskGiB: 120, memoryGiB: 8, vmType: "qemu" },
    });
    expect(input.configuration.vmType).toBe("qemu");
  });

  it("rejects an invalid VM driver on update", () => {
    expect(() =>
      parseUpdateRuntimeInstanceInput({
        configuration: { cpus: 6, diskGiB: 120, memoryGiB: 8, vmType: "kvm" },
      }),
    ).toThrow("VM 드라이버");
  });

  it("rejects a non-boolean Rosetta on update", () => {
    expect(() =>
      parseUpdateRuntimeInstanceInput({
        configuration: { cpus: 6, diskGiB: 120, memoryGiB: 8, rosetta: "yes" },
      }),
    ).toThrow("Rosetta");
  });
});
