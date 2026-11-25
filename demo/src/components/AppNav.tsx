import type { ReactNode } from "react";
import { Tabs } from "@heroui/react";

type AppNavProps = {
  /** Developer slot: the key of the screen being shown ("settings" or "agents"). */
  selectedKey?: string;
  /** Developer slot: called with the key of the tab the user picked. */
  onSelectionChange?: (key: string) => void;
  /** Developer slot: the Settings screen. */
  settings?: ReactNode;
  /** Developer slot: the Agents screen. */
  agents?: ReactNode;
};

export function AppNav({ selectedKey, onSelectionChange, settings, agents }: AppNavProps) {
  return (
    <Tabs selectedKey={selectedKey} onSelectionChange={(key) => onSelectionChange?.(String(key))}>
      <Tabs.ListContainer>
        <Tabs.List aria-label="Sections">
          <Tabs.Tab id="settings">
            Settings
            <Tabs.Indicator />
          </Tabs.Tab>
          <Tabs.Tab id="agents">
            Agents
            <Tabs.Indicator />
          </Tabs.Tab>
        </Tabs.List>
      </Tabs.ListContainer>
      <Tabs.Panel className="pt-8" id="settings">
        {settings}
      </Tabs.Panel>
      <Tabs.Panel className="pt-8" id="agents">
        {agents}
      </Tabs.Panel>
    </Tabs>
  );
}
