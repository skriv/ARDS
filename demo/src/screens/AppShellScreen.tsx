import * as React from "react"

import {
  AppShellSidebar,
  appPages,
  type AppPage,
} from "@/components/app-shell-sidebar"
import { ThemeSwitch } from "@/components/theme-switch"
import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"

// App screen: three-page sidebar, header with the page title and a light/dark switch.
// Page content is a placeholder; the real pages are not designed yet.
export function AppShellScreen() {
  const [page, setPage] = React.useState<AppPage>("dashboard")
  const [dark, setDark] = React.useState(() =>
    document.documentElement.classList.contains("dark"),
  )

  // Dark mode is the `dark` class on <html>, so the whole screen (and the dialog) follows it.
  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", dark)
  }, [dark])

  const title = appPages.find((p) => p.id === page)?.title

  return (
    <SidebarProvider>
      <AppShellSidebar activePage={page} onNavigate={setPage} />
      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 data-vertical:h-4" />
          <h1 className="text-base font-medium">{title}</h1>
          <div className="ml-auto">
            <ThemeSwitch dark={dark} onDarkChange={setDark} />
          </div>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4">
          <div className="grid auto-rows-min gap-4 md:grid-cols-3">
            <div className="aspect-video rounded-xl bg-muted/50" />
            <div className="aspect-video rounded-xl bg-muted/50" />
            <div className="aspect-video rounded-xl bg-muted/50" />
          </div>
          <div className="min-h-96 flex-1 rounded-xl bg-muted/50" />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
