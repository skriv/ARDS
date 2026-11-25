import { Button, Spinner } from "@heroui/react";

type SaveButtonProps = {
  /** Developer slot: runs when the user presses the button. */
  onPress?: () => void;
  /** Developer slot: true while the save request is running. */
  isPending?: boolean;
  /** Developer slot: true when there is nothing to save or the form is invalid. */
  isDisabled?: boolean;
};

export function SaveButton({ onPress, isPending, isDisabled }: SaveButtonProps) {
  return (
    <Button data-ards-id="settings-save-button" variant="primary" size="md" onPress={onPress} isPending={isPending} isDisabled={isDisabled}>
      {({ isPending: pending }) => (
        <>
          {pending ? <Spinner color="current" size="sm" /> : null}
          {pending ? "Saving" : "Save changes"}
        </>
      )}
    </Button>
  );
}
