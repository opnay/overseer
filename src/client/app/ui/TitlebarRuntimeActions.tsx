import { apiRequest } from "@/shared/api";
import type { OperationAccepted } from "@contracts/contracts.ts";
import { Button } from "@opnay/city-ds-react/button";
import { Tooltip } from "@opnay/city-ds-react/tooltip";
import { Play, RefreshCw, RotateCw, Square, type LucideIcon } from "lucide-react";
import { useAppSession } from "../runtime/AppSession.tsx";

const vmCommands = {
  start: { label: "VM 시작", icon: Play },
  stop: { label: "VM 중지", icon: Square },
  restart: { label: "VM 재시작", icon: RotateCw },
};

function TitlebarAction({
  label,
  icon: Icon,
  iconOnly,
  onClick,
  disabled,
}: {
  label: string;
  icon: LucideIcon;
  iconOnly: boolean;
  onClick(): void;
  disabled?: boolean;
}) {
  const icon = <Icon aria-hidden="true" size={14} />;
  if (!iconOnly) {
    return (
      <Button disabled={disabled} onClick={onClick} size="sm" variant="outline">
        {icon}
        {label}
      </Button>
    );
  }

  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        render={
          <Button
            aria-label={label}
            disabled={disabled}
            iconOnly
            onClick={onClick}
            size="sm"
            variant="outline"
          />
        }
      >
        {icon}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner>
          <Tooltip.Popup>{label}</Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function TitlebarRuntimeActions({ compact }: { compact: boolean }) {
  const { dashboard, mutate, operations, refreshPage, submitting } = useAppSession();
  const phase = dashboard?.runtime.phase;
  const vmBusy =
    Boolean(submitting) ||
    operations.some(
      ({ status, target }) =>
        (status === "queued" || status === "running") && target.resource === "runtime",
    );

  const run = (action: keyof typeof vmCommands) => {
    void mutate({
      key: "titlebar-vm-" + action,
      request: () => apiRequest<OperationAccepted>("/runtime/" + action, { method: "POST" }),
    }).catch(() => undefined);
  };

  return (
    <>
      {phase === "running" ? (
        <div aria-label="VM 제어" className="overseer-vm-command-group" role="group">
          <TitlebarAction
            {...vmCommands.stop}
            iconOnly
            disabled={vmBusy}
            onClick={() => run("stop")}
          />
          <TitlebarAction
            {...vmCommands.restart}
            iconOnly
            disabled={vmBusy}
            onClick={() => run("restart")}
          />
        </div>
      ) : null}
      {phase === "stopped" ? (
        <TitlebarAction
          {...vmCommands.start}
          iconOnly
          disabled={vmBusy}
          onClick={() => run("start")}
        />
      ) : null}
      <TitlebarAction label="새로고침" icon={RefreshCw} iconOnly={compact} onClick={refreshPage} />
    </>
  );
}
