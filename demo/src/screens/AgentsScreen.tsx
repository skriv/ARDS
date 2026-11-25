import { useState } from "react";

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
    <section>
      <h1 className="mb-6 text-2xl font-semibold">Agents</h1>
      <ul className="divide-y divide-gray-300 rounded border border-gray-300 bg-white">
        {list.map((agent) => (
          <li key={agent.id} className="flex items-center justify-between px-4 py-3">
            <div>
              <div className="font-medium">{agent.name}</div>
              <div className="text-sm text-gray-600">{agent.channel}</div>
            </div>
            <span className="cursor-pointer text-sm text-red-600 underline" onClick={() => setPendingDelete(agent.id)}>
              Delete
            </span>
          </li>
        ))}
        {list.length === 0 && <li className="px-4 py-6 text-center text-gray-600">No agents yet</li>}
      </ul>

      {target && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40">
          <div className="w-80 rounded bg-white p-5 shadow-lg">
            <div className="mb-2 font-semibold">Delete {target.name}?</div>
            <p className="mb-5 text-sm text-gray-700">Callers will no longer reach this agent.</p>
            <div className="flex justify-end gap-3">
              <span className="cursor-pointer px-3 py-1.5 text-sm" onClick={() => setPendingDelete(null)}>
                Cancel
              </span>
              <span
                className="cursor-pointer rounded bg-red-600 px-3 py-1.5 text-sm text-white"
                onClick={() => {
                  setList(list.filter((agent) => agent.id !== target.id));
                  setPendingDelete(null);
                }}
              >
                Delete
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
