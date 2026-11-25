# Sidebar user log out contract · v1

At the bottom of the sidebar, a person opens their user menu and chooses Log out. In v1, the Log out item is shown in the destructive (red) colour (L02), and choosing it no longer acts at once: it opens a confirmation dialog titled "Alert" (L03). "Cancel" closes the dialog and keeps the person signed in (L04, L05); "Yes" closes the dialog and calls the log-out handler, which is not wired yet and does nothing (L06).

## Scope

- `src/components/nav-user.tsx`
- `src/components/app-sidebar.tsx`
- `src/components/ui/alert-dialog.tsx`
- `src/components/ui/dropdown-menu.tsx`

## Integration

- `NavUser` takes a new optional prop `onLogout: () => void`, called once when the person presses "Yes" in the dialog, after which the dialog closes. `app-sidebar.tsx` renders `<NavUser user={data.user} />` without it, so "Yes" does nothing today. Wire `onLogout` to the real sign-out: end the session, clear local user data, and send the person to the sign-in screen.
- If sign-out can fail or take time, decide with the designer what the person sees (a pending state on "Yes", an error message); this version has neither, and a new contract version must describe them.
- The user shown in the menu comes from `data.user` in `app-sidebar.tsx` (sample values "shadcn", "m@example.com"); replace it with the signed-in user. This change does not touch it.

## Acceptance scenarios

| ID | Action or condition | Expected observation |
| --- | --- | --- |
| L01 | Open the dashboard and press the user button at the bottom of the sidebar. | The user menu opens with the name and email, "Upgrade to Pro", "Account", "Billing", "Notifications" and, last, "Log out". |
| L02 | Look at "Log out" and point at it. | "Log out" and its icon are red (destructive colour); on hover or keyboard focus its background is a light red. The other items keep the normal colour. |
| L03 | Choose "Log out" by click, or by moving to it with the arrow keys and pressing Enter. | The menu closes and a modal dialog opens over a dimmed page, titled "Alert", with the text "Do you really want to log out?" and two buttons: "Cancel" (outlined) and "Yes" (red text on a light red background). Keyboard focus is on "Cancel"; Tab stays inside the dialog and the page behind cannot be used. |
| L04 | Press "Cancel". | The dialog closes. The person is still signed in and the sidebar is unchanged. Keyboard focus returns to the user button. |
| L05 | Open the dialog again and press Escape. | The dialog closes, as with "Cancel". Clicking the dimmed area outside it does not close it. |
| L06 | Open the dialog again and press "Yes". | The dialog closes, focus returns to the user button and `onLogout` is called once. Before wiring nothing else happens: the person stays on the dashboard. After wiring the person is signed out and sees the sign-in screen. |
| L07 | Switch to dark mode (the `dark` class on `<html>`) and repeat L02–L03. | "Log out", the dialog text and both buttons stay readable; "Yes" stays red. |

## Verification

Video of the flow on sample data (L01–L07, light then dark): [`.ards/recordings/sidebar-user-logout.mp4`](../recordings/sidebar-user-logout.mp4).

Run the scenarios in the running app at `devUrl` from `.ards/config.json`. Before wiring, check L06 by confirming the dialog closes and the page stays as it was. After wiring, confirm in L06 that the session is gone (reloading the page does not show the dashboard) and that pressing "Cancel" in L04 never signs out. If sign-out goes through a network call, make it slow and failing at the HTTP boundary and agree with the designer on what the dialog shows.
