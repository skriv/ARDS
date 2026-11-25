import { AppSidebar } from "@/components/app-sidebar"
import { LoginForm } from "@/components/login-form"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

function DashboardHeader() {
  const { isMobile, state } = useSidebar()
  const compact = !isMobile && state === "collapsed"

  return (
    <header
      className={cn(
        "flex shrink-0 items-center gap-2 transition-all ease-linear",
        compact ? "h-12" : "h-16",
      )}
    >
      <div className="flex items-center gap-2 px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 data-vertical:h-4" />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem className="hidden md:block">
              <BreadcrumbLink href="#">Build Your Application</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden md:block" />
            <BreadcrumbItem>
              <BreadcrumbPage>Data Fetching</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
    </header>
  )
}

// SidebarProvider saves its state in the `sidebar_state` cookie; read it back so a
// collapsed sidebar stays collapsed after a reload.
function savedSidebarOpen() {
  return !document.cookie.split("; ").includes("sidebar_state=false")
}

export function DashboardScreen() {
  return (
    <SidebarProvider defaultOpen={savedSidebarOpen()}>
      <AppSidebar />
      <SidebarInset>
        <DashboardHeader />
        <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
          <div className="flex min-h-screen flex-1 items-center justify-center rounded-xl bg-muted/50 p-6 md:min-h-min md:p-10">
            <div className="w-full max-w-sm">
              <LoginForm />
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
