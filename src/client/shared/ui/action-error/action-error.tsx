import { Alert } from "@opnay/city-ds-react/alert";

export function ActionErrorBanner({
  title = "작업을 완료하지 못했습니다.",
  message,
  descriptionId,
  level = 2,
}: {
  title?: string;
  message: string;
  descriptionId?: string;
  level?: 2 | 3;
}) {
  return (
    <Alert.Root appearance="subtle" aria-describedby={descriptionId} tone="destructive">
      <Alert.Title level={level}>{title}</Alert.Title>
      <Alert.Description className="overseer-action-error-description" id={descriptionId}>
        {message}
      </Alert.Description>
    </Alert.Root>
  );
}

export function failedActionButtonProps(descriptionId?: string) {
  return {
    "aria-describedby": descriptionId,
    "data-action-error": descriptionId ? "" : undefined,
  };
}
