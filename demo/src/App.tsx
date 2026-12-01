import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShellScreen } from "./screens/AppShellScreen";

export function App() {
  return (
    <TooltipProvider>
      <AppShellScreen />
    </TooltipProvider>
  );
}
