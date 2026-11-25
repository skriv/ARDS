# Sidebar projects "More" contract · v1

In the sidebar's Projects group, the last row "More" sits under the project list and lets a person reach more projects. In v1, the row's icon becomes the plain three-dots icon (`DotsThreeIcon`, `size={24}`) instead of the outlined one (P01, P02); the row's text, colour and behaviour are unchanged.

## Scope

- `src/components/nav-projects.tsx`

## Integration

Nothing new to wire. The "More" row is a `SidebarMenuButton` with no handler, as before this change; what it should open (a full projects list, a dialog) is still a product decision and stays unwired. The project list itself comes from the screen's existing `projects` prop; this change does not touch it.

## Acceptance scenarios

| ID | Action or condition | Expected observation |
| --- | --- | --- |
| P01 | Open the dashboard with the sidebar expanded. | The Projects group lists the projects, then a last row "More" in the muted sidebar colour. Its icon is three plain dots in a row (not outlined circles), the same colour as the "More" text. |
| P02 | Look at the "More" row next to the project rows. | The dots icon is aligned with the project icons above it and the text "More" starts at the same left edge as the project names. Nothing overflows or wraps. |
| P03 | Hover the "More" row, then move to it with Tab. | The row highlights on hover like the other rows, and keyboard focus shows a visible focus ring. The icon stays visible in both states. |
| P04 | Collapse the sidebar on desktop. | The whole Projects group, including "More", is hidden, as before the change. Expanding the sidebar shows it again. |
| P05 | Hover a project row and open its own menu (the three-dots action on the right). | The per-project action keeps its outlined dots icon and opens View Project, Share Project and Delete Project, unchanged. |
| P06 | Switch the page to dark mode (the `dark` class on `<html>`). | The "More" row and its icon stay readable in the muted sidebar colour. |

## Verification

Run the scenarios in the running app at `devUrl` from `.ards/config.json`. No backend is involved: there is nothing to slow down or fail. For P02, compare the icon's rendered box with the project icons above it.
