import { AlertDialog, Button } from "@heroui/react";

type DeleteAgentDialogProps = {
  /** Developer slot: true while the confirmation is shown. */
  isOpen?: boolean;
  /** Developer slot: called with false when the dialog closes for any reason. */
  onOpenChange?: (isOpen: boolean) => void;
  /** Developer slot: name of the agent being deleted. */
  agentName: string;
  /** Developer slot: runs when the user confirms the deletion. */
  onConfirm?: () => void;
};

export function DeleteAgentDialog({ isOpen, onOpenChange, agentName, onConfirm }: DeleteAgentDialogProps) {
  return (
    <AlertDialog.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <AlertDialog.Container>
        <AlertDialog.Dialog>
          <AlertDialog.Header>
            <AlertDialog.Icon status="danger" />
            <AlertDialog.Heading>Delete {agentName}?</AlertDialog.Heading>
          </AlertDialog.Header>
          <AlertDialog.Body>Callers will no longer reach this agent.</AlertDialog.Body>
          <AlertDialog.Footer>
            <Button slot="close" variant="tertiary">
              Cancel
            </Button>
            <Button slot="close" variant="danger" onPress={onConfirm}>
              Delete
            </Button>
          </AlertDialog.Footer>
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  );
}
