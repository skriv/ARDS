import { TooltipProvider } from "@/components/ui/tooltip";
import { DashboardScreen } from "./screens/DashboardScreen";

export function App() {
  return (
    <TooltipProvider>
      <DashboardScreen />
    </TooltipProvider>
  );
}
