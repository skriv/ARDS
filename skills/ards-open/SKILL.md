---
name: ards-open
description: Open a project for a designer or PM from a GitHub link — download it into the user's projects folder (or reuse the copy already there), bring it up to date with production, install what it needs, start the app and show it, changing nothing. Use for "/ards-open <link>", "open this project", "show me the app", "open https://github.com/…", "where am I", "what do I have".
---

# Open a project

The user gives a link to a GitHub repository (or a file, branch or pull request in it) and wants to see the app. They may not be a developer: speak their language, in plain words, one short line per step.

Follow [../ards-design/references/setup.md](../ards-design/references/setup.md) and [../ards-design/references/open-project.md](../ards-design/references/open-project.md), sections 1–9: find the project, download it or reuse it, move this session to it, bring it up to date with production, install what it needs, deal with missing secrets, start the app and open it in the browser on the screen the user cares about.

Change nothing in the project's code and commit nothing, except bringing the branch up to date with production as open-project.md says.

End with the "Where am I" summary and the next step: `/ards-design` and what to change, or `/ards-code-review` for a developer's pull request.

Asked only "where am I" or "what do I have", in a project that is already open: show the summary without downloading or starting anything.
