import { useEffect, useState } from "react";
import { AppNav } from "./components/AppNav";
import { SettingsScreen } from "./screens/SettingsScreen";
import { AgentsScreen } from "./screens/AgentsScreen";

const screens = ["settings", "agents"] as const;
type Screen = (typeof screens)[number];

function currentScreen(): Screen {
  const key = window.location.hash.replace("#/", "");
  return screens.includes(key as Screen) ? (key as Screen) : "settings";
}

export function App() {
  const [screen, setScreen] = useState<Screen>(currentScreen);

  useEffect(() => {
    const onHashChange = () => setScreen(currentScreen());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <AppNav
        selectedKey={screen}
        onSelectionChange={(key) => {
          window.location.hash = `#/${key}`;
        }}
        settings={<SettingsScreen />}
        agents={<AgentsScreen />}
      />
    </div>
  );
}
