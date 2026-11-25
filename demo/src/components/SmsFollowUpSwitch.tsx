import { Switch } from "@heroui/react";

type SmsFollowUpSwitchProps = {
  /** Developer slot: whether the follow-up is on. */
  isSelected?: boolean;
  /** Developer slot: called with the new value when the user toggles it. */
  onChange?: (isSelected: boolean) => void;
};

export function SmsFollowUpSwitch({ isSelected, onChange }: SmsFollowUpSwitchProps) {
  return (
    <Switch isSelected={isSelected} onChange={onChange}>
      <Switch.Content>
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        Send an SMS follow-up after each call
      </Switch.Content>
    </Switch>
  );
}
