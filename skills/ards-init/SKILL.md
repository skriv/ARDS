---
name: ards-init
description: Connect ARDS (Agentic Ready Design System) to the project in the current folder — find how the app is run and which branch design pull requests go into, ask the role, and create the .ards folder. Installs nothing and changes nothing in the project's code. Use when the user says "connect ARDS", "/ards-init", or starts design work in a project that has no .ards/config.json.
---

# Connect ARDS to a project

ARDS lets a designer or PM change the interface of an existing project. Every change gets a contract in `.ards/contracts/` that says what was replaced and how the flow must work, and the developer's later work is reviewed against it.

ARDS is only a set of skills. It has no scripts, installs no packages and does not care how the project is built: any framework, any component library, any styling. This skill only creates the `.ards/` folder. Speak to the user in their language and in plain words; they may not be a developer.

## Steps

1. **Look at the project.** Change nothing. Find out:
   - how the app is started for development and at which address it opens (the project's README, its run scripts, its dev server config);
   - the branch design pull requests go into: `git symbolic-ref --short refs/remotes/origin/HEAD` without `origin/`, otherwise `main`;
   - the user's git email: `git config user.email`.
   If you cannot tell how the app is started, ask the user or the developers; do not guess.
2. **Ask the role** if the user has not said it: designer / PM, or developer. The role is stored only on this machine.
3. **Create `.ards/`:**
   - `.ards/config.json`:
     ```json
     {
       "ardsVersion": "0.2",
       "devCommand": "<the command that starts the app>",
       "devUrl": "<the address it opens at>",
       "baseBranch": "<the branch from step 1>",
       "designers": ["<the user's git email, only when the role is designer>"]
     }
     ```
     If the file exists, keep it and only fill in what is missing. A config written by ARDS 0.1 has more fields (`theme`, `themePaths`, `mainCss`, `legacy`, `allowedImports`, `sourceGlobs`, `packageManager`): they are no longer used; offer to remove them and set `ardsVersion` to `"0.2"`.
   - `.ards/local.json`: `{ "role": "designer" }` or `{ "role": "developer" }`.
   - the folders `.ards/contracts/` and `.ards/recordings/` (with a `.gitkeep` each, so they are committed);
   - in `.gitignore`, if missing: `.ards/local.json`, `.ards/reports/`, `.ards/tmp/`.
4. **Check the address.** Start the app with `devCommand` and open `devUrl`: it must really be this project. If another app answers there, find the right address and put it in `devUrl`. Do not change the project's own settings without asking.
5. **Check that you can open the app in a browser.** Walking a contract's scenarios needs a browser tool in this session (a built-in browser, a browser MCP server, or a browser CLI already on the machine). ARDS does not install one. If there is none, say so: scenarios can then only be read, not walked, until the user adds one.
6. **Designers list.** `designers` holds the git emails allowed to change contracts. A developer must not add themselves.
7. **Offer CODEOWNERS** (apply only on a yes): `.ards/contracts/` owned by the designers.
8. **Commit** the `.ards/` folder and the `.gitignore` lines as their own commit ("Connect ARDS") — ask before committing.

## Tell the user at the end

The role on this machine, the app address, the branch pull requests go into, whether a browser tool is available, and the next step: `/ards-design` for a designer, `/ards-code-review` for a developer.
