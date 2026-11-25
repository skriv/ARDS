import { FieldError, Input, Label, TextField } from "@heroui/react";

type BusinessNameFieldProps = {
  /** Developer slot: the current business name. */
  value?: string;
  /** Developer slot: called with the new text on every edit. */
  onChange?: (value: string) => void;
  /** Developer slot: true when the name is not acceptable. */
  isInvalid?: boolean;
};

export function BusinessNameField({ value, onChange, isInvalid }: BusinessNameFieldProps) {
  return (
    <TextField fullWidth name="businessName" value={value} onChange={onChange} isInvalid={isInvalid}>
      <Label>Business name</Label>
      <Input placeholder="Your business" />
      <FieldError>Business name is required</FieldError>
    </TextField>
  );
}
