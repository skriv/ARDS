import { Button } from "@heroui/react";

type DeleteAgentButtonProps = {
  /** Name of the agent, used for the accessible label. */
  agentName: string;
  /** Developer slot: runs when the user asks to delete this agent. */
  onPress?: () => void;
};

export function DeleteAgentButton({ agentName, onPress }: DeleteAgentButtonProps) {
  return (
    <Button variant="danger-soft" size="sm" aria-label={`Delete ${agentName}`} onPress={onPress}>
      Delete
    </Button>
  );
}
