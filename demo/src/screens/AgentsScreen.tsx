import { useState } from "react";
import { Card, Typography } from "@heroui/react";
import { DeleteAgentButton } from "../components/DeleteAgentButton";
import { DeleteAgentDialog } from "../components/DeleteAgentDialog";

const agents = [
  { id: "a1", name: "Front desk", channel: "Phone" },
  { id: "a2", name: "After-hours booking", channel: "SMS" },
  { id: "a3", name: "Website chat", channel: "Chat" },
];

export function AgentsScreen() {
  const [list, setList] = useState(agents);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const target = list.find((agent) => agent.id === pendingDelete);

  return (
    <section className="flex flex-col gap-6">
      <Typography type="h2">Agents</Typography>
      <div className="flex flex-col gap-3">
        {list.map((agent) => (
          <Card key={agent.id} className="flex-row items-center justify-between">
            <Card.Header>
              <Card.Title>{agent.name}</Card.Title>
              <Card.Description>{agent.channel}</Card.Description>
            </Card.Header>
            <DeleteAgentButton agentName={agent.name} onPress={() => setPendingDelete(agent.id)} />
          </Card>
        ))}
        {list.length === 0 && (
          <Typography color="muted" type="body-sm">
            No agents yet
          </Typography>
        )}
      </div>

      <DeleteAgentDialog
        isOpen={target !== undefined}
        onOpenChange={(isOpen) => {
          if (!isOpen) setPendingDelete(null);
        }}
        agentName={target?.name ?? ""}
        onConfirm={() => {
          if (target) setList(list.filter((agent) => agent.id !== target.id));
          setPendingDelete(null);
        }}
      />
    </section>
  );
}
