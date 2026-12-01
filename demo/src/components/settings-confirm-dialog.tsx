import * as React from "react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

// Asks before the person goes to Settings. Opened by the "Settings" item in the sidebar.
export function SettingsConfirmDialog({
  open,
  onOpenChange,
  onAgree,
  returnFocusRef,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAgree: () => void
  // The control that opened the dialog; focus goes back to it when the dialog closes.
  returnFocusRef?: React.RefObject<HTMLElement | null>
}) {
  const contentRef = React.useRef<HTMLDivElement>(null)

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        ref={contentRef}
        // Focus the dialog itself, not a button: Tab then reaches "Cancel" and "Agree".
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          contentRef.current?.focus()
        }}
        onCloseAutoFocus={(event) => {
          if (returnFocusRef?.current) {
            event.preventDefault()
            returnFocusRef.current.focus()
          }
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Do you want to view the settings?</AlertDialogTitle>
          <AlertDialogDescription>
            You can change your agent&apos;s greeting, business hours and phone
            numbers there.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onAgree}>Agree</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
