import { Accordion } from "@opnay/city-ds-react/accordion";
import { Alert } from "@opnay/city-ds-react/alert";
import { AlertDialog } from "@opnay/city-ds-react/alert-dialog";
import { Button } from "@opnay/city-ds-react/button";
import { Checkbox } from "@opnay/city-ds-react/checkbox";
import { Dialog } from "@opnay/city-ds-react/dialog";
import { Field } from "@opnay/city-ds-react/field";
import { Input } from "@opnay/city-ds-react/input";
import { Menu } from "@opnay/city-ds-react/menu";
import { Tooltip } from "@opnay/city-ds-react/tooltip";
import { Ellipsis, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import type {
  DeleteRuntimeInstanceInput,
  DockerEngineConfigurationSnapshot,
  LimaVmType,
  RuntimeInstanceResources,
  RuntimeInstanceSummary,
  UpdateRuntimeInstanceInput,
} from "@contracts/contracts.ts";
import { apiRequest } from "@/shared/api";
import { archLabel, mountTypeLabel } from "./instance-vm-labels.ts";
import { isForeignArch, isQemuMissing, supportsMount } from "./instance-vm-options.ts";
import { LimaSelectField } from "./lima-select-field.tsx";
import { RuntimeInstanceResourceFields } from "./runtime-instance-resource-fields.tsx";

const FALLBACK_VM_TYPES = [
  { available: true, label: "Apple Virtualization (VZ)", value: "vz" },
  { available: true, label: "QEMU", value: "qemu" },
] as const;

function instanceResources(instance: RuntimeInstanceSummary): RuntimeInstanceResources | undefined {
  const configuration = instance.configuration;
  if (!configuration) return undefined;
  return {
    cpus: configuration.cpus,
    diskGiB: configuration.diskGiB,
    memoryGiB: configuration.memoryGiB,
  };
}

function resourcesEqual(
  left: RuntimeInstanceResources | undefined,
  right: RuntimeInstanceResources | undefined,
): boolean {
  return Boolean(
    left &&
    right &&
    left.cpus === right.cpus &&
    left.diskGiB === right.diskGiB &&
    left.memoryGiB === right.memoryGiB,
  );
}

export function RuntimeInstanceActions({
  busy,
  instance,
  onDelete,
  onForceStop,
  onSelect,
  onUpdate,
  selectionLocked,
}: {
  busy: boolean;
  instance: RuntimeInstanceSummary;
  onDelete(name: string, input: DeleteRuntimeInstanceInput): Promise<void>;
  onForceStop(name: string): Promise<void>;
  onSelect(name: string): Promise<void>;
  onUpdate(name: string, input: UpdateRuntimeInstanceInput): Promise<void>;
  selectionLocked: boolean;
}) {
  const initialResources = instanceResources(instance);
  const initialRosetta = instance.configuration?.rosetta === true;
  const initialVmType = instance.configuration?.vmType;
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [forceStopOpen, setForceStopOpen] = useState(false);
  const [resources, setResources] = useState(initialResources);
  const [rosetta, setRosetta] = useState(initialRosetta);
  const [vmType, setVmType] = useState<LimaVmType>(initialVmType ?? "vz");
  const [configurationSnapshot, setConfigurationSnapshot] =
    useState<DockerEngineConfigurationSnapshot>();
  const [confirmation, setConfirmation] = useState("");
  const [formError, setFormError] = useState<string>();
  const editable = instance.managed && Boolean(initialResources);
  const deletable = instance.managed && !(selectionLocked && instance.active);
  const unavailableReason = !instance.managed
    ? "Overseer 관리 대상 아님"
    : selectionLocked && instance.active
      ? "환경 변수로 고정됨"
      : undefined;

  useEffect(() => {
    if (!editOpen) return;
    let active = true;
    void apiRequest<DockerEngineConfigurationSnapshot>("/runtime/configuration")
      .then((next) => active && setConfigurationSnapshot(next))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [editOpen]);

  const openEdit = () => {
    setResources(instanceResources(instance));
    setRosetta(instance.configuration?.rosetta === true);
    setVmType(instance.configuration?.vmType ?? "vz");
    setFormError(undefined);
    setEditOpen(true);
  };

  const update = async () => {
    if (!resources) return;
    setFormError(undefined);
    try {
      await onUpdate(instance.name, {
        configuration: {
          ...resources,
          ...(rosetta !== initialRosetta ? { rosetta } : {}),
          ...(vmType !== initialVmType ? { vmType } : {}),
        },
      });
      setEditOpen(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "인스턴스를 수정하지 못했습니다.");
    }
  };

  const { arch, mountType } = instance.configuration ?? {};
  const qemuMissing = vmType === "qemu" && isQemuMissing(configurationSnapshot, arch);
  const otherVmType = initialVmType === "vz" ? "qemu" : "vz";
  const switchRestriction = !supportsMount(otherVmType, mountType)
    ? `${mountType} 마운트는 ${otherVmType === "vz" ? "VZ" : "QEMU"}에서 사용할 수 없습니다.`
    : otherVmType === "vz" && isForeignArch(configurationSnapshot, arch)
      ? "VZ는 Mac과 같은 아키텍처만 지원합니다."
      : otherVmType === "qemu" && initialRosetta
        ? "QEMU로 전환하려면 먼저 Rosetta를 끄고 저장하세요."
        : undefined;

  return (
    <>
      <Menu.Root density="compact">
        <Tooltip.Root>
          <Tooltip.Trigger
            render={
              <Menu.Trigger
                disabled={busy}
                render={
                  <Button
                    aria-label={`${instance.name} 인스턴스 메뉴`}
                    iconOnly
                    size="sm"
                    type="button"
                    variant="ghost"
                  />
                }
              >
                <Ellipsis aria-hidden="true" size={16} />
              </Menu.Trigger>
            }
          />
          <Tooltip.Portal>
            <Tooltip.Positioner side="top" sideOffset={6}>
              <Tooltip.Popup>{instance.name} 인스턴스 메뉴</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
        <Menu.Portal>
          <Menu.Positioner align="end" sideOffset={6}>
            <Menu.Popup>
              <Menu.Item
                disabled={instance.active || !instance.prepared || selectionLocked}
                onClick={() => void onSelect(instance.name).catch(() => undefined)}
              >
                {instance.active ? "현재 Docker Engine으로 사용 중" : "Docker Engine으로 사용"}
              </Menu.Item>
              <Menu.Separator />
              <Menu.Item disabled={!editable} onClick={openEdit}>
                수정
              </Menu.Item>
              {instance.status.toLowerCase() === "broken" ? (
                <>
                  <Menu.Separator />
                  <Menu.Item onClick={() => setForceStopOpen(true)} variant="destructive">
                    강제 중지
                  </Menu.Item>
                </>
              ) : null}
              <Menu.Separator />
              <Menu.Item
                disabled={!deletable}
                onClick={() => setDeleteOpen(true)}
                variant="destructive"
              >
                삭제
              </Menu.Item>
              {unavailableReason ? (
                <>
                  <Menu.Separator />
                  <Menu.Item disabled>{unavailableReason}</Menu.Item>
                </>
              ) : null}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

      <Dialog.Root onOpenChange={setEditOpen} open={editOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop />
          <Dialog.Viewport>
            <Dialog.Popup scroll="body" size="md">
              <Dialog.Header>
                <Dialog.Title>{instance.name} 인스턴스 수정</Dialog.Title>
                <Dialog.Description>
                  VM 자원·Rosetta·VM 드라이버를 변경합니다. 실행 중이면 VM을 중지하고 수정한 뒤 다시
                  시작합니다.
                </Dialog.Description>
              </Dialog.Header>
              <Dialog.Body>
                <div className="overseer-instance-create-form">
                  {resources ? (
                    <RuntimeInstanceResourceFields
                      configuration={resources}
                      minimumDiskGiB={initialResources?.diskGiB}
                      onChange={setResources}
                    />
                  ) : null}
                  <Field.Root>
                    <Field.Label>Rosetta</Field.Label>
                    <label className="overseer-checkbox-label">
                      <Checkbox
                        aria-label="Rosetta로 x86_64 컨테이너 실행"
                        checked={rosetta}
                        disabled={vmType !== "vz"}
                        onCheckedChange={(checked) => setRosetta(checked)}
                      />
                      Apple Silicon에서 x86_64 컨테이너 실행
                    </label>
                    {vmType !== "vz" ? (
                      <Field.Description>VZ 드라이버에서만 사용할 수 있습니다.</Field.Description>
                    ) : null}
                  </Field.Root>
                  <Accordion.Root>
                    <Accordion.Item value="vm-options">
                      <Accordion.Header>
                        <Accordion.Trigger>옵션</Accordion.Trigger>
                      </Accordion.Header>
                      <Accordion.Panel>
                        <div className="overseer-settings-grid">
                          <LimaSelectField
                            description={switchRestriction}
                            label="VM 드라이버"
                            onChange={(value) => {
                              const next = value as LimaVmType;
                              setVmType(next);
                              if (next === "qemu") setRosetta(false);
                            }}
                            options={(configurationSnapshot?.vmTypes ?? FALLBACK_VM_TYPES).map(
                              (option) => ({
                                ...option,
                                available: option.value === initialVmType || !switchRestriction,
                              }),
                            )}
                            value={vmType}
                          />
                          <Field.Root>
                            <Field.Label>아키텍처</Field.Label>
                            <Input
                              aria-label="아키텍처"
                              disabled
                              value={archLabel(instance.configuration?.arch)}
                            />
                            <Field.Description>생성 후 변경할 수 없습니다.</Field.Description>
                          </Field.Root>
                          <Field.Root>
                            <Field.Label>마운트 타입</Field.Label>
                            <Input
                              aria-label="마운트 타입"
                              disabled
                              value={mountTypeLabel(instance.configuration?.mountType)}
                            />
                            <Field.Description>생성 후 변경할 수 없습니다.</Field.Description>
                          </Field.Root>
                        </div>
                      </Accordion.Panel>
                    </Accordion.Item>
                  </Accordion.Root>
                  {qemuMissing ? (
                    <Alert.Root tone="warning">
                      <Alert.Title level={3}>QEMU가 설치되지 않았습니다.</Alert.Title>
                      <Alert.Description>
                        QEMU 드라이버로 전환하려면 brew install qemu로 설치한 뒤 다시 시도하십시오.
                      </Alert.Description>
                    </Alert.Root>
                  ) : null}
                  {formError ? (
                    <Alert.Root tone="destructive">
                      <Alert.Title level={3}>인스턴스를 수정하지 못했습니다.</Alert.Title>
                      <Alert.Description>{formError}</Alert.Description>
                    </Alert.Root>
                  ) : null}
                </div>
              </Dialog.Body>
              <Dialog.Footer>
                <Dialog.Close render={<Button variant="outline" />}>취소</Dialog.Close>
                <Button
                  disabled={
                    busy ||
                    !resources ||
                    (vmType !== initialVmType && Boolean(switchRestriction)) ||
                    (resourcesEqual(resources, initialResources) &&
                      rosetta === initialRosetta &&
                      vmType === initialVmType)
                  }
                  onClick={() => void update()}
                  type="button"
                >
                  <Save aria-hidden="true" size={14} />
                  저장
                </Button>
              </Dialog.Footer>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>

      {forceStopOpen ? (
        <AlertDialog.Root onOpenChange={setForceStopOpen} open>
          <AlertDialog.Portal>
            <AlertDialog.Backdrop />
            <AlertDialog.Viewport>
              <AlertDialog.Popup>
                <AlertDialog.Title>
                  {instance.name} 인스턴스를 강제로 중지하시겠습니까?
                </AlertDialog.Title>
                <AlertDialog.Description>
                  응답하지 않는 VM 프로세스를 정리합니다. VM과 디스크는 삭제하지 않지만 실행 중인
                  작업은 즉시 중단될 수 있습니다.
                </AlertDialog.Description>
                <div className="overseer-dialog-actions">
                  <AlertDialog.Cancel render={<Button variant="outline" />}>
                    취소
                  </AlertDialog.Cancel>
                  <AlertDialog.Action
                    destructive
                    disabled={busy}
                    onClick={() => void onForceStop(instance.name).catch(() => undefined)}
                    render={<Button variant="destructive" />}
                  >
                    강제 중지
                  </AlertDialog.Action>
                </div>
              </AlertDialog.Popup>
            </AlertDialog.Viewport>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      ) : null}

      {deleteOpen ? (
        <AlertDialog.Root
          onOpenChange={(open) => {
            setDeleteOpen(open);
            if (!open) setConfirmation("");
          }}
          open
        >
          <AlertDialog.Portal>
            <AlertDialog.Backdrop />
            <AlertDialog.Viewport>
              <AlertDialog.Popup>
                <AlertDialog.Title>{instance.name} 인스턴스를 삭제하시겠습니까?</AlertDialog.Title>
                <AlertDialog.Description>
                  VM 내부의 컨테이너·이미지·볼륨·네트워크가 모두 삭제됩니다. 호스트의 Compose 등록
                  정보와 작업 기록은 유지됩니다.
                  {instance.active ? " 활성 Docker Engine 연결도 해제됩니다." : ""}
                </AlertDialog.Description>
                <Field.Root>
                  <Field.Label>인스턴스 이름 확인</Field.Label>
                  <Input
                    aria-label="인스턴스 이름 확인"
                    autoComplete="off"
                    onChange={(event) => setConfirmation(event.target.value)}
                    placeholder={instance.name}
                    value={confirmation}
                  />
                  <Field.Description>위 인스턴스 이름을 정확히 입력하십시오.</Field.Description>
                </Field.Root>
                <div className="overseer-dialog-actions">
                  <AlertDialog.Cancel render={<Button variant="outline" />}>
                    취소
                  </AlertDialog.Cancel>
                  <AlertDialog.Action
                    destructive
                    disabled={busy || confirmation !== instance.name}
                    onClick={() =>
                      void onDelete(instance.name, { confirmation }).catch(() => undefined)
                    }
                    render={<Button variant="destructive" />}
                  >
                    <Trash2 aria-hidden="true" size={14} />
                    삭제
                  </AlertDialog.Action>
                </div>
              </AlertDialog.Popup>
            </AlertDialog.Viewport>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      ) : null}
    </>
  );
}
