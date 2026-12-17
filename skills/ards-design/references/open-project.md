# Open the project

A PM or designer should only have to give a link and say what they want. Everything in this page happens before the real work, every time any ARDS skill starts. Speak in plain words: one short status line per step ("Downloading the project… done"), technical detail only when something fails, and then always with what to do next.

## 1. Which project

- **A link was given** (`https://github.com/<owner>/<repo>`, or a link to a file, branch or pull request in it): the project is `<owner>/<repo>`. A pull request link also names the branch to open (for `/ards-code-review`). A link to anything other than `github.com`: say "ARDS works only with GitHub for now" and stop. A broken link: ask for the repository link.
- **No link**, and the session's folder is a git project: work there.
- **No link and no project**: ask for the repository link.

## 2. Where projects live

`git config --global --get ards.projectsDir`. When it is not set, propose a ready folder instead of asking an open question: "I'll keep your projects in `~/Downloads/ARDS` — OK, or another folder?" On OK (or another path), create the folder (`mkdir -p`) and save it with `git config --global ards.projectsDir "<full path>"`. Never use a folder inside another git project. A project lives in `<projectsDir>/<owner>/<repo>`; no other list is kept.

## 3. Get it

- **GitHub sign-in:** `gh auth status`. Not signed in: tell the user to run `gh auth login` in the Terminal and come back. Do not handle their credentials.
- **Owner outside the user's organisations** (not the user and not in `gh api user/orgs --jq '.[].login'`): ask once before downloading — installing a project runs its own scripts.
- **Not downloaded yet:** `gh repo clone <owner>/<repo> "<projectsDir>/<owner>/<repo>"`. No access (not found / 403 / 404): "You don't have access to `<owner>/<repo>`. Ask its owner for access." Stop.
- **Already there:** check `git -C <path> remote get-url origin` names the same repository. If it does not, say so and stop; never overwrite the folder.

## 4. Open it

Only the Claude desktop app is supported. Move this session to the project folder with the app's change-directory tool: the move takes effect when the current turn ends, so until then use the project's full path in every command. If the tool is not there or the user declines, start a new session in that folder and tell the user to open it — one click — and stop here; the new session continues.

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

**The runtime version first.** Before any install, read the version the project pins for its runtime — for Node: `.nvmrc`, `.node-version`, `.tool-versions`, `volta` or `engines` in `package.json`, the version its CI sets up; the same idea for other stacks (`.python-version`, `.ruby-version`, …) — and compare it with the one installed (`node -v`). Never guess a version the project does not pin: use what is installed and, if the tests then fail on the version, tell the user to ask the developers to pin it.

- **It matches** (`engines` is a range: any version inside it): go on, silently.
- **It differs, and the user has a version manager** (`fnm`, `nvm`, `volta`, `mise`, `asdf`): install the pinned version with it, without asking — this changes nothing in the project or the system. One line: "Installing Node 24 for this project… done".
- **It differs, and there is no version manager:** ask once — "This project needs Node 24, you have Node 26. Install a version manager (fnm) so each project gets its own version?" — and install on the user's yes. Never replace the system-wide runtime.

Shell state does not carry from one command to the next, so a `use` in an earlier step does nothing later: run every install, build, test and start command through the pinned version (`fnm exec --using=<version> -- pnpm test`, `nvm exec <version> pnpm test`, `mise exec node@<version> -- pnpm test`), and build it into `ards.devCommand` and `ards.demoCommand`. Remember the version in `git config ards.runtimeVersion` and check again only when the pin changes.

If the lock file (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `bun.lockb`, `poetry.lock`, `Gemfile.lock`, …) is new or changed since the last install, install exactly what it locks, with the project's own package manager and its frozen-lockfile mode (`pnpm install --frozen-lockfile`, `npm ci`, …) — without asking, for projects of the user's organisation. Never add, remove or upgrade a package. Remember the installed lock file's hash in `git config ards.lockHash`. Another missing tool (pnpm, …): say what is missing and how to install it; install it on the user's yes.

## 7. Run without secrets (demo mode)

Many apps need a `.env` file, keys or a backend to start. A designer or PM has none of that, and must not need it: ARDS runs the app on what the project already has for its own tests. Never search for real secrets, invent them or ask for them in the chat.

Try in this order, and use the first that works:

1. **The project's own no-secrets start**: a demo or mock mode in its scripts, or an `.env.example` with safe values that the README says to copy.
2. **The project's end-to-end test setup.** Most projects start the real app for their browser tests with safe test settings and a simulated backend. Find it: the Playwright or Cypress config (`playwright.config.*`, `cypress.config.*`, an `e2e/` folder), its `webServer` / start command, the environment it sets (look for `E2E`, `TEST`, `MOCK` values), how it fakes the backend (request routing such as Playwright `page.route`, MSW handlers, a mock server, fixtures) and how it signs in (tokens put into storage, a fake login). Then build a **demo** from those parts that runs in the **desktop app's built-in browser**, so the user sees everything in one window next to the chat. Everything goes into `.git/ards/demo/`, never into the project:
   - **The app:** started the way the tests start it, but with the dev command instead of a production preview (changes show at once), and with every API address in its test settings pointed at the demo address below.
   - **The demo server** at one local address (for example `http://127.0.0.1:4400`): it answers the requests the tests' simulated backend handles, using the project's own mock code — if that code expects a test-runner object (a Playwright `Route`), give it a small stand-in with the same methods (`request().url()`, `method()`, `headers()`, `postDataJSON()`, `fulfill()`); everything else, including the live-reload websocket, it passes to the app's dev server. Same address for both, so there are no cross-origin problems.
   - **Sign-in:** a page on the demo server, `/__ards/login`, that puts the same test tokens into the browser's storage as the tests do and then opens the app.
   - **Data:** seed it with the project's own helpers, **the way the project's tests for the screen in question seed it** — read those tests' setup and copy it (an account and an organisation profile, a few records). A screen that crashes or shows "Something went wrong" in the demo usually lacks a piece of seed data that its tests add; look there first.
   - **Running it:** if the mock code is TypeScript, run the server through the project's own test runner (one "test" that starts the server and waits forever), from the test folder, with the project's tools on `PATH` (`PATH="<project>/node_modules/.bin:$PATH"`), in the background as section 8 says: it prints its ready line and waits forever, so never wait for it to end.
   Open `<demo address>/__ards/login` in the built-in browser and check the screen the user wants (page and console, section 8). Save the start command in `git config ards.demoCommand` and the address in `ards.demoUrl`, so the next run starts it at once. If the project's test setup changes, rebuild the demo.
3. **Storybook** (or a similar component workbench with mock data): it usually needs no secrets. Use it to show and check components and widgets; say plainly that it is the workbench, not the app. Stories that mock the network with a service worker (MSW) fail in the desktop app's built-in browser ("Failed to register the Service Worker"); open them with `agent-browser` or Claude in Chrome.
4. **Nothing works:** tell the user "To start the app, you need the `.env` file. Ask a developer for it (through the password manager) and put it in `<full path of the project folder>`." Never read it, print it or commit it. Until then, build the change on sample data and run the project's build, type checks and tests; say in the contract's Verification and in the pull request: "scenarios not checked in the app: no `.env`". The first time, give the user a ready message for the developers asking for a demo mode or test settings; the user sends it.

In demo mode the scenarios, the before-and-after screenshots ([impact.md](impact.md)) and `/ards-record` all work on the demo address. The data is the project's test data: never real customers.

## 8. Start the app

**A server never finishes, so never wait for it to.** The dev server and the demo run until they are stopped; a command that starts one in the foreground blocks the work until someone kills it by hand. Start every one of them (`devCommand`, `demoCommand`, the base copy in [impact.md](impact.md)) like this:

1. If its address already answers, use it: do not start a second copy.
2. Start it **in the background** with its output going to a log in `.git/ards/` (the demo: `.git/ards/demo/run.log`): the shell tool's background option where it has one (in Claude Code, `run_in_background`), otherwise `nohup <command> > <log> 2>&1 &`. Remember its process id.
3. Wait for it to be ready, checking every few seconds, for up to 3 minutes: the demo's ready line (`ARDS_DEMO_READY`) in the log, or its address answering. Then go on to the next step at once: never wait for the command itself to end.
4. If it is not ready in 3 minutes, or the log shows an error or the process exited, show the user the last lines of the log and stop it; do not retry in a loop.
5. Stop only the servers you started, by their process id, when the work is done or the user asks; a server the user started stays.

If `ards.demoCommand` is set, start the demo (section 7) and open `ards.demoUrl` + `/__ards/login` instead; otherwise start `ards.devCommand` if nothing answers at `ards.devUrl`; restart it after an update changed the project. Open `devUrl` in the browser, on the screen the request is about.

An answer from the server is not a working app. After opening, look at the page and the browser console: a blank page or an error at start-up (for example "requires a non-empty partnerIdn", a missing `VITE_…`/`NEXT_PUBLIC_…` value) means missing configuration — go to section 7. Never tell the user the app is open when it shows nothing.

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
