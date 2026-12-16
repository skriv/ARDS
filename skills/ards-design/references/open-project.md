# Open the project

A PM or designer should only have to give a link and say what they want. Everything in this page happens before the real work, every time any ARDS skill starts. Speak in plain words: one short status line per step ("Downloading the project… done"), technical detail only when something fails, and then always with what to do next.

## 1. Which project

- **A link was given** (`https://github.com/<owner>/<repo>`, or a link to a file, branch or pull request in it): the project is `<owner>/<repo>`. A pull request link also names the branch to open (for `/ards-code-review`). A link to anything other than `github.com`: say "ARDS works only with GitHub for now" and stop. A broken link: ask for the repository link.
- **No link**, and the session's folder is a git project: work there.
- **No link and no project**: ask for the repository link.

## 2. Where projects live

`git config --global --get ards.projectsDir`. When it is not set, ask once: "Where should I keep your projects? I suggest `~/ARDS Projects`." Save the answer with `git config --global ards.projectsDir "<path>"`. A project lives in `<projectsDir>/<owner>/<repo>`; no other list is kept.

## 3. Get it

- **GitHub sign-in:** `gh auth status`. Not signed in: tell the user to run `gh auth login` in the Terminal and come back. Do not handle their credentials.
- **Owner outside the user's organisations** (not the user and not in `gh api user/orgs --jq '.[].login'`): ask once before downloading — installing a project runs its own scripts.
- **Not downloaded yet:** `gh repo clone <owner>/<repo> "<projectsDir>/<owner>/<repo>"`. No access (not found / 403 / 404): "You don't have access to `<owner>/<repo>`. Ask its owner for access." Stop.
- **Already there:** check `git -C <path> remote get-url origin` names the same repository. If it does not, say so and stop; never overwrite the folder.

## 4. Open it

Only the Claude desktop app is supported. Move this session to the project folder (the app's change-directory tool when it is available). If the session cannot move, start a new session in that folder and tell the user to open it — one click — and stop here; the new session continues.

## 5. Bring it up to date with production

"Production" is the base branch (`ards.baseBranch`, setup.md; it may be `develop`, `main`, `release`, `production`). Every time: `git fetch origin`, then:

| Where the user is | What to do |
| --- | --- |
| On the base branch, no changes of their own | `git merge --ff-only origin/<base>`, silently |
| An open batch (no pull request yet) | `git merge --no-edit origin/<base>` into the batch branch; one line: "pulled in the latest changes from production" |
| A batch with an open pull request | Ask "There are new changes in production — update your pull request?" On yes: merge as above, then push |
| Uncommitted work | Never merge over it. Ask whether to save it to the batch first (`/ards-design` step 8) |

A pull request link for `/ards-code-review`: `gh pr checkout <number>` instead, then merge as for an open pull request only if the developer asks.

**On a conflict** (production changed the same place): stop and explain in plain words — "the developers also changed the header of the Agents screen; here is their version, here is yours". Propose how to combine them, show the result in the running app, and commit the merge only on the user's yes. If it needs a developer's decision: `git merge --abort`, the user's work stays as it was, and tell them whom to ask.

## 6. Install what the project needs

If the lock file (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `bun.lockb`, `poetry.lock`, `Gemfile.lock`, …) is new or changed since the last install, install exactly what it locks, with the project's own package manager and its frozen-lockfile mode (`pnpm install --frozen-lockfile`, `npm ci`, …) — without asking, for projects of the user's organisation. Never add, remove or upgrade a package. Remember the installed lock file's hash in `git config ards.lockHash`. Missing tool (pnpm, the right Node version): say what is missing and how to install it; install it on the user's yes.

## 7. Secrets

Many apps need a `.env` file or keys to start.

- The project starts without them (mocks, a demo mode, an `.env.example` with safe values the README says to copy): use that.
- It needs real secrets: never search for them, invent them or ask for them in the chat. Tell the user: "To start the app, you need the `.env` file. Ask a developer for it (through the password manager) and put it in `<full path of the project folder>`." Never read it, print it or commit it.
- Until then, the work goes on: build the change on sample data, run the project's build, type checks and tests, but do not open the app. Say in the contract's Verification and in the pull request: "scenarios not checked in the app: no `.env`".
- The first time this happens in a project, give the user a ready message for the developers: "So that designers and PMs can run the project, please add a demo mode without the backend, or an `.env.example` with test keys." The user sends it; never send it yourself.

## 8. Start the app

Start `ards.devCommand` if nothing answers at `ards.devUrl`; restart it after an update changed the project. Open `devUrl` in the browser, on the screen the request is about.

## 9. Where am I

At the start of the work, and whenever the user asks "what do I have?", show:

```
Project: <repo> (<base>, up to date)
App: open, <devUrl>
In progress: <N> changes (<name> · v<N>, …)
Videos: <n> of <N>
Pull request: <not open | link> · Jira task: <none | KEY-n>
Next: <the next step>
```

Keep the desktop app's task list current with the skill's steps, so the user sees where the work is.
