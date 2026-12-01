import { MoonIcon } from "@phosphor-icons/react"

import { Field, FieldLabel } from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"

// Light / dark switch for the header. Off = light theme, on = dark theme.
export function ThemeSwitch({
  dark,
  onDarkChange,
}: {
  dark: boolean
  onDarkChange: (dark: boolean) => void
}) {
  return (
    <Field orientation="horizontal" className="w-auto">
      <FieldLabel htmlFor="theme-switch" className="font-normal">
        <MoonIcon aria-hidden="true" />
        Dark mode
      </FieldLabel>
      <Switch
        id="theme-switch"
        checked={dark}
        onCheckedChange={onDarkChange}
      />
    </Field>
  )
}
