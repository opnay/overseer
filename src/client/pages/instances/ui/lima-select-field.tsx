import { Field } from "@opnay/city-ds-react/field";
import { Select } from "@opnay/city-ds-react/select";

export interface LimaSelectOption {
  available: boolean;
  label: string;
  value: string;
}

export function LimaSelectField({
  description,
  label,
  onChange,
  options,
  value,
}: {
  description?: string;
  label: string;
  onChange(value: string): void;
  options: LimaSelectOption[];
  value: string;
}) {
  return (
    <Field.Root>
      <Field.Label>{label}</Field.Label>
      <Select.Root
        items={Object.fromEntries(
          options.map(({ label: itemLabel, value: itemValue }) => [itemValue, itemLabel]),
        )}
        onValueChange={(next) => next && onChange(String(next))}
        value={value}
      >
        <Select.Trigger aria-label={label}>
          <Select.Value />
          <Select.Icon />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.List>
                {options.map((option) => (
                  <Select.Item disabled={!option.available} key={option.value} value={option.value}>
                    <Select.ItemIndicator />
                    <Select.ItemText>{option.label}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
      {description ? <Field.Description>{description}</Field.Description> : null}
    </Field.Root>
  );
}
