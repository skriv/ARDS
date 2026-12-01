# App shell navigation contract · v1

A person uses the app screen: a left sidebar with three pages ("Dashboard", "Settings", "Help"), a header showing the current page's title, and a "Dark mode" switch that changes the theme of the whole screen. "Dashboard" and "Help" open straight away (A02). "Settings" asks first in a modal dialog, "Do you want to view the settings?": "Cancel" or Escape keeps the person on the current page (A04, A05), and "Agree" opens Settings (A06). When the dialog opens, focus is on the dialog itself, not on a button (A03). In v1 the screen is new: it replaces the dashboard demo as the screen the app shows, and the page content is a placeholder (A01).

## Scope

- `src/App.tsx`
- `src/screens/AppShellScreen.tsx`
- `src/components/app-shell-sidebar.tsx`
- `src/components/settings-confirm-dialog.tsx`
- `src/components/theme-switch.tsx`

## Integration

- **Pages.** `AppShellSidebar` takes `activePage: "dashboard" | "settings" | "help"` and `onNavigate(page)`. Today `AppShellScreen` keeps the page in local state and shows only the title and grey placeholder blocks. Wire `onNavigate` to the real routes (Dashboard, Settings, Help) and set `activePage` from the current route, so a reload or a direct link selects the right item. Building the three pages is not part of this contract.
- **Settings confirmation.** `onNavigate("settings")` is called once, only after "Agree". "Cancel", Escape and clicking outside never navigate. If opening Settings needs data or permission checks, those happen after "Agree". Agree with the designer what the person sees if they fail; this version has no error state.
- **Theme.** `ThemeSwitch` takes `dark: boolean` and `onDarkChange(dark)`. `AppShellScreen` keeps the theme in local state, starts in light mode, and puts the `dark` class on `<html>` while it is on. The choice is **not saved**: a reload returns to light. Decide with the designer whether to save it (per user or per browser) and whether to follow the system setting on first visit, then load it before the first paint so the screen doesn't flash.
- **Sample data:** none. The three pages are fixed navigation entries (`appPages` in `app-shell-sidebar.tsx`), not loaded data.
- **App entry.** `App.tsx` now renders `AppShellScreen` instead of `DashboardScreen`. `DashboardScreen` (with the Projects and user menu from contracts `sidebar-projects-more` and `sidebar-user-logout`) stays in the code but is not shown. Decide where those menus belong in the real app.

## Acceptance scenarios

| ID | Action or condition | Expected observation |
| --- | --- | --- |
| A01 | Open the app. | Light theme. The sidebar on the left lists "Dashboard", "Settings", "Help", each with an icon; "Dashboard" is highlighted as the current page. The header shows the sidebar toggle, the title "Dashboard" and, on the right, a moon icon, the label "Dark mode" and a switch that is off. Below, grey placeholder blocks fill the page. |
| A02 | Press "Help" in the sidebar. | "Help" becomes highlighted and the header title reads "Help". No dialog opens. Pressing "Dashboard" brings back the title "Dashboard" the same way. |
| A03 | Press "Settings" in the sidebar, by click or by moving focus to it and pressing Enter. | A modal dialog opens over a dimmed page with the title "Do you want to view the settings?", the text "You can change your agent's greeting, business hours and phone numbers there." and two buttons: "Cancel" (outlined) and "Agree" (filled). Keyboard focus is on the dialog itself, not on a button: neither button shows a focus ring, and a screen reader announces the title and text. Tab moves to "Cancel", then "Agree", and stays inside the dialog; the page behind cannot be used. The current page is still highlighted in the sidebar. |
| A04 | Press "Cancel". | The dialog closes. The page, title and highlighted item stay as before. Focus returns to "Settings" in the sidebar. |
| A05 | Open the dialog again and press Escape. | The dialog closes, as with "Cancel". Clicking the dimmed area outside it does not close it. |
| A06 | Open the dialog again and press "Agree". | The dialog closes, "Settings" becomes highlighted, the header title reads "Settings", and focus is on "Settings" in the sidebar. After wiring, the Settings page opens. |
| A07 | Turn on the "Dark mode" switch, by click on the switch or its label, or with Space when it has focus. | The whole screen switches to the dark theme at once: sidebar, header, page and placeholders. The switch shows as on. Turning it off returns to the light theme. |
| A08 | In dark mode, repeat A02–A06. | The sidebar items, header title, dialog title, text and both buttons stay readable; the highlighted item stays visible. Pages change the same way as in light mode. |
| A09 | Collapse the sidebar with the toggle in the header (or Ctrl/Cmd+B), then point at each icon. | The sidebar shrinks to icons only; each icon shows a tooltip with its page name. "Settings" still opens the dialog. The toggle expands the sidebar again. |
| A10 | Open the app on a phone-width window and press the sidebar toggle. | The sidebar opens as a panel over the page with the three items; choosing "Dashboard" or "Help" changes the title and the panel stays open; "Settings" opens the dialog over it, with "Agree" above "Cancel", each full width. |

## Verification

Run the scenarios in the running app at `devUrl` from `.ards/config.json`, in light then dark mode. A01–A10 run on the current build without any backend. After wiring, check in A02 and A06 that the URL and the page content change, that a reload keeps the selected page, and in A04–A05 that no navigation happens. Once the theme choice is saved, check that A07 survives a reload with no light flash.
