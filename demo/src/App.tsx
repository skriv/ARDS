import { useEffect, useState } from "react";
import { SettingsScreen } from "./screens/SettingsScreen";
import { AgentsScreen } from "./screens/AgentsScreen";

const routes = {
  "#/settings": { label: "Settings", screen: <SettingsScreen /> },
  "#/agents": { label: "Agents", screen: <AgentsScreen /> },
} as const;

type Route = keyof typeof routes;

function currentRoute(): Route {
  return window.location.hash in routes ? (window.location.hash as Route) : "#/settings";
}

export function App() {
  const [route, setRoute] = useState<Route>(currentRoute);

  useEffect(() => {
    const onHashChange = () => setRoute(currentRoute());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <nav className="mb-8 flex gap-4 border-b border-gray-300 pb-3">
        {(Object.keys(routes) as Route[]).map((key) => (
          <a
            key={key}
            href={key}
            className={key === route ? "font-semibold text-blue-700" : "text-gray-600 hover:text-gray-900"}
          >
            {routes[key].label}
          </a>
        ))}
      </nav>
      {routes[route].screen}
    </div>
  );
}
