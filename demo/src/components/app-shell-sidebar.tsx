import * as React from "react"
import { GearIcon, QuestionIcon, SquaresFourIcon } from "@phosphor-icons/react"

import { SettingsConfirmDialog } from "@/components/settings-confirm-dialog"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"

export type AppPage = "dashboard" | "settings" | "help"

export const appPages: { id: AppPage; title: string; icon: React.ReactNode }[] = [
  { id: "dashboard", title: "Dashboard", icon: <SquaresFourIcon /> },
  { id: "settings", title: "Settings", icon: <GearIcon /> },
  { id: "help", title: "Help", icon: <QuestionIcon /> },
]

// Left sidebar with three pages. "Settings" asks first (SettingsConfirmDialog);
// the page changes only after "Agree".
export function AppShellSidebar({
  activePage,
  onNavigate,
  ...props
}: {
  activePage: AppPage
  onNavigate: (page: AppPage) => void
} & Omit<React.ComponentProps<typeof Sidebar>, "children">) {
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const settingsButtonRef = React.useRef<HTMLButtonElement>(null)

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {appPages.map((page) => (
                <SidebarMenuItem key={page.id}>
                  <SidebarMenuButton
                    ref={page.id === "settings" ? settingsButtonRef : undefined}
                    isActive={activePage === page.id}
                    aria-current={activePage === page.id ? "page" : undefined}
                    tooltip={page.title}
                    onClick={() =>
                      page.id === "settings"
                        ? setConfirmOpen(true)
                        : onNavigate(page.id)
                    }
                  >
                    {page.icon}
                    <span>{page.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
      <SettingsConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onAgree={() => onNavigate("settings")}
        returnFocusRef={settingsButtonRef}
      />
    </Sidebar>
  )
}
