import { Button } from "@opnay/city-ds-react/button";
import { Tooltip } from "@opnay/city-ds-react/tooltip";
import type { ReactNode } from "react";
import { failedActionButtonProps } from "@/shared/ui/action-error";

export function RowIconAction({
  children,
  disabled,
  errorDescriptionId,
  label,
  onClick,
}: {
  children: ReactNode;
  disabled: boolean;
  errorDescriptionId?: string;
  label: string;
  onClick(): void;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        render={
          <Button
            {...failedActionButtonProps(errorDescriptionId)}
            aria-label={label}
            disabled={disabled}
            iconOnly
            onClick={onClick}
            size="sm"
            type="button"
            variant="ghost"
          />
        }
      >
        {children}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner side="top" sideOffset={6}>
          <Tooltip.Popup>{label}</Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
