import { Accordion } from "@opnay/city-ds-react/accordion";
import { Alert } from "@opnay/city-ds-react/alert";
import { Button } from "@opnay/city-ds-react/button";
import { Checkbox } from "@opnay/city-ds-react/checkbox";
import { Dialog } from "@opnay/city-ds-react/dialog";
import { Field } from "@opnay/city-ds-react/field";
import { Input } from "@opnay/city-ds-react/input";
import { Plus, ServerCog } from "lucide-react";
import { useEffect, useState } from "react";
import type {
  CreateRuntimeInstanceInput,
  DockerEngineConfigurationSnapshot,
  LimaArch,
  LimaMountType,
  LimaVmType,
} from "@contracts/contracts.ts";
import { apiRequest } from "@/shared/api";
import { isForeignArch, isQemuMissing, supportsMount } from "./instance-vm-options.ts";
import { LimaSelectField } from "./lima-select-field.tsx";
import { RuntimeInstanceResourceFields } from "./runtime-instance-resource-fields.tsx";

const DEFAULT_CONFIGURATION: CreateRuntimeInstanceInput["configuration"] = {
  arch: "auto",
  cpus: 4,
  diskGiB: 100,
  memoryGiB: 4,
  mountType: "auto",
  provider: "lima",
  rosetta: false,
  vmType: "vz",
};

interface RuntimeInstanceCreateDialogProps {
  busy: boolean;
  onSubmit(input: CreateRuntimeInstanceInput): Promise<void>;
  refreshToken: string;
}

export function RuntimeInstanceCreateDialog({
  busy,
  onSubmit,
  refreshToken,
}: RuntimeInstanceCreateDialogProps) {
  const [snapshot, setSnapshot] = useState<DockerEngineConfigurationSnapshot>();
  const [loadError, setLoadError] = useState<string>();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [configuration, setConfiguration] = useState(DEFAULT_CONFIGURATION);
  const [formError, setFormError] = useState<string>();

  useEffect(() => {
    let active = true;
    setLoadError(undefined);
    void apiRequest<DockerEngineConfigurationSnapshot>("/runtime/configuration")
      .then((next) => active && setSnapshot(next))
      .catch(
        (error: unknown) =>
          active &&
          setLoadError(
            error instanceof Error ? error.message : "VM 생성 설정을 불러오지 못했습니다.",
          ),
      );
    return () => {
      active = false;
    };
  }, [refreshToken]);

  const submit = async () => {
    setFormError(undefined);
    try {
      await onSubmit({ configuration, name });
      setOpen(false);
      setName("");
      setConfiguration(DEFAULT_CONFIGURATION);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "인스턴스를 만들지 못했습니다.");
    }
  };

  const rosettaDisabled = configuration.vmType !== "vz" || snapshot?.rosettaAvailable === false;
  const rosettaReason =
    configuration.vmType !== "vz"
      ? "VZ 드라이버에서만 사용할 수 있습니다."
      : snapshot?.rosettaUnavailableReason;
  const qemuMissing =
    configuration.vmType === "qemu" && isQemuMissing(snapshot, configuration.arch);

  return (
    <Dialog.Root
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          setConfiguration(DEFAULT_CONFIGURATION);
          setFormError(undefined);
          setName("");
        }
      }}
      open={open}
    >
      <Dialog.Trigger
        disabled={busy || !snapshot}
        render={<Button size="sm" type="button" />}
        title={loadError}
      >
        <Plus aria-hidden="true" size={14} />
        인스턴스 만들기
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop />
        <Dialog.Viewport>
          <Dialog.Popup scroll="body" size="md">
            <Dialog.Header>
              <Dialog.Title>VM 인스턴스 만들기</Dialog.Title>
              <Dialog.Description>
                선택한 드라이버와 자원으로 Lima VM을 만듭니다.
              </Dialog.Description>
            </Dialog.Header>
            <Dialog.Body>
              <div className="overseer-instance-create-form">
                <Field.Root>
                  <Field.Label>인스턴스 이름</Field.Label>
                  <Input
                    aria-label="인스턴스 이름"
                    autoComplete="off"
                    onChange={(event) => setName(event.target.value)}
                    placeholder="예: overseer"
                    value={name}
                  />
                  <Field.Description>
                    소문자·숫자로 시작하고 점·밑줄·하이픈을 사용할 수 있습니다.
                  </Field.Description>
                </Field.Root>
                <RuntimeInstanceResourceFields
                  configuration={configuration}
                  onChange={(resources) =>
                    setConfiguration((current) => ({ ...current, ...resources }))
                  }
                />
                <Field.Root>
                  <Field.Label>Rosetta</Field.Label>
                  <label className="overseer-checkbox-label">
                    <Checkbox
                      aria-label="Rosetta로 x86_64 컨테이너 실행"
                      checked={configuration.rosetta === true}
                      disabled={rosettaDisabled}
                      onCheckedChange={(rosetta) =>
                        setConfiguration((current) => ({ ...current, rosetta }))
                      }
                    />
                    Apple Silicon에서 x86_64 컨테이너 실행
                  </label>
                  {rosettaReason ? <Field.Description>{rosettaReason}</Field.Description> : null}
                </Field.Root>
                <Accordion.Root>
                  <Accordion.Item value="vm-options">
                    <Accordion.Header>
                      <Accordion.Trigger>옵션</Accordion.Trigger>
                    </Accordion.Header>
                    <Accordion.Panel>
                      <div className="overseer-settings-grid">
                        <Field.Root>
                          <Field.Label>실행 환경</Field.Label>
                          <Input aria-label="실행 환경" disabled value="Lima VM" />
                        </Field.Root>
                        <LimaSelectField
                          label="VM 드라이버"
                          onChange={(value) =>
                            setConfiguration((current) => ({
                              ...current,
                              arch:
                                value === "vz" && isForeignArch(snapshot, current.arch)
                                  ? "auto"
                                  : current.arch,
                              mountType: supportsMount(value as LimaVmType, current.mountType)
                                ? current.mountType
                                : "auto",
                              rosetta: value === "qemu" ? false : current.rosetta,
                              vmType: value as LimaVmType,
                            }))
                          }
                          options={(snapshot?.vmTypes ?? []).map((option) => ({
                            ...option,
                            available: true,
                          }))}
                          value={configuration.vmType}
                        />
                        <LimaSelectField
                          description={
                            configuration.vmType === "vz"
                              ? "VZ는 Mac과 같은 아키텍처만 지원합니다."
                              : undefined
                          }
                          label="아키텍처"
                          onChange={(value) =>
                            setConfiguration((current) => ({ ...current, arch: value as LimaArch }))
                          }
                          options={(snapshot?.archs ?? []).map((option) =>
                            configuration.vmType === "vz" && isForeignArch(snapshot, option.value)
                              ? { ...option, available: false }
                              : option,
                          )}
                          value={configuration.arch ?? "auto"}
                        />
                        <LimaSelectField
                          description={
                            configuration.vmType === "vz"
                              ? "9p는 QEMU에서만 사용할 수 있습니다."
                              : "virtiofs는 VZ에서만 사용할 수 있습니다."
                          }
                          label="마운트 타입"
                          onChange={(value) =>
                            setConfiguration((current) => ({
                              ...current,
                              mountType: value as LimaMountType,
                            }))
                          }
                          options={(snapshot?.mountTypes ?? []).map((option) =>
                            !supportsMount(configuration.vmType, option.value)
                              ? { ...option, available: false }
                              : option,
                          )}
                          value={configuration.mountType ?? "auto"}
                        />
                      </div>
                    </Accordion.Panel>
                  </Accordion.Item>
                </Accordion.Root>
                {qemuMissing ? (
                  <Alert.Root tone="warning">
                    <Alert.Title level={3}>QEMU가 설치되지 않았습니다.</Alert.Title>
                    <Alert.Description>
                      QEMU 드라이버로 인스턴스를 만들려면 brew install qemu로 설치한 뒤 다시
                      시도하십시오.
                    </Alert.Description>
                  </Alert.Root>
                ) : null}
                {formError ? (
                  <Alert.Root tone="destructive">
                    <Alert.Title level={3}>인스턴스를 만들지 못했습니다.</Alert.Title>
                    <Alert.Description>{formError}</Alert.Description>
                  </Alert.Root>
                ) : null}
              </div>
            </Dialog.Body>
            <Dialog.Footer>
              <Dialog.Close render={<Button variant="outline" />}>취소</Dialog.Close>
              <Button disabled={busy || !name.trim()} onClick={() => void submit()} type="button">
                <ServerCog aria-hidden="true" size={14} />
                인스턴스 만들기
              </Button>
            </Dialog.Footer>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
