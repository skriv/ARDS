---
name: ards-record
description: Record a short video of an ARDS design change — the whole flow of the contract, scenario by scenario, on the running app. The video goes into the batch's Jira task as an attachment — never into the repository or the pull request; the pull request only links to it. Use for "/ards-record", "record the change", "record how it works", "make a video of the changes".
---

# Record a change

Recording is done with `agent-browser`, a browser command-line tool that records video, and `ffmpeg`. They live on the user's computer, not in the project: nothing is added to the project's dependencies. The video never goes into the repository or the pull request: it is attached to the batch's Jira task, and the pull request only links to it there. Read [../ards-design/references/setup.md](../ards-design/references/setup.md) and [open-project.md](../ards-design/references/open-project.md) first; the request may come with a repository link.

1. **Check the tools.** Run `agent-browser doctor --offline --quick`.
   - `agent-browser` is not installed: tell the user it is needed to record video and, on their yes, install it with `npm install -g agent-browser`. If the check then finds no Chrome, run `agent-browser install`.
   - `ffmpeg` is missing (`which ffmpeg`): tell the user and, on their yes, install it the way their system does (`brew install ffmpeg` on macOS).
   - The user says no, or an install fails: say that the video cannot be recorded, and stop.
2. **Pick the contract:** the id the user names, or the one in `.git/ards/<batch>/contracts/` this batch is working on; if several fit, list them and ask.
3. **Record the flow.** Start the app if it is not running (`ards.devCommand`, or the demo), in the background and only until it is ready ([open-project.md](../ards-design/references/open-project.md), section 8), then:
   - `agent-browser skills get core --ref video-recording` for the current commands;
   - `agent-browser set viewport 1280 800`, open `ards.devUrl` at the flow's first screen; in demo mode (`ards.demoCommand`, open-project.md section 7) open `<ards.demoUrl>/__ards/login` first, which signs in and opens the app;
   - `agent-browser record start .git/ards/<batch>/recordings/<id>.mp4 --cursor`;
   - walk the scenarios in the contract's order, at a pace a person can follow (about a second between steps), using the pointer for clicks and the keyboard where a scenario says so; skip scenarios that need a forced failure unless the user asks for them;
   - `agent-browser record stop`.
   The app shows sample data only; if the screen shows anything that looks like real customer data, stop and tell the user before saving the video anywhere.
4. **Attach it to the Jira task** ([repo-rules.md](../ards-design/references/repo-rules.md), "Videos and screenshots go to the Jira task"). If the batch has its task already (`git config --get branch.<batch branch>.ardsJira`), ask "Attach the video to <KEY-n>?" and attach it on yes. If not, keep it in `.git/ards/<batch>/recordings/<id>.mp4`: `/ards-pr` attaches it once the task is settled. Tell the user which it is.

Never commit the video, never put it into the pull request or the contract, and never send it anywhere other than the batch's Jira task without the user's yes.
