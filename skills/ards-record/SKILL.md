---
name: ards-record
description: Record a short video of an ARDS design change — the whole flow of the contract, scenario by scenario, on the running app. The video is never committed — it is saved outside the project, and its link goes into the pull request description. Use for "/ards-record", "record the change", "record how it works", "make a video of the changes".
---

# Record a change

Recording is done with `agent-browser`, a browser command-line tool that records video, and `ffmpeg`. They live on the user's computer, not in the project: nothing is added to the project's dependencies. The video never goes into the repository: it is saved outside the project, and the pull request links to it. Read [../ards-design/references/setup.md](../ards-design/references/setup.md) and [open-project.md](../ards-design/references/open-project.md) first; the request may come with a repository link.

1. **Check the tools.** Run `agent-browser doctor --offline --quick`.
   - `agent-browser` is not installed: tell the user it is needed to record video and, on their yes, install it with `npm install -g agent-browser`. If the check then finds no Chrome, run `agent-browser install`.
   - `ffmpeg` is missing (`which ffmpeg`): tell the user and, on their yes, install it the way their system does (`brew install ffmpeg` on macOS).
   - The user says no, or an install fails: say that the video cannot be recorded, and stop.
2. **Pick the contract:** the id the user names, or the one in `.git/ards/<batch>/contracts/` this batch is working on; if several fit, list them and ask.
3. **Record the flow.** Start the app if it is not running (`ards.devCommand`), then:
   - `agent-browser skills get core --ref video-recording` for the current commands;
   - `agent-browser set viewport 1280 800`, open `ards.devUrl` at the flow's first screen; in demo mode (`ards.demoCommand`, open-project.md section 7) attach to the demo window instead with `agent-browser connect <ards.demoPort>`;
   - `agent-browser record start .git/ards/<batch>/recordings/<id>.mp4 --cursor`;
   - walk the scenarios in the contract's order, at a pace a person can follow (about a second between steps), using the pointer for clicks and the keyboard where a scenario says so; skip scenarios that need a forced failure unless the user asks for them;
   - `agent-browser record stop`.
   The app shows sample data only; if the screen shows anything that looks like real customer data, stop and tell the user before saving the video anywhere.
4. **Put it where the team can see it.** Read `git config --get ards.videoDir`.
   - Not set: ask once where videos should go — a folder on this computer that the company's approved storage syncs (Google Drive, Dropbox, a shared drive), or "nowhere, I will attach it myself". Save the answer with `git config ards.videoDir "<path>"` (or `none`).
   - A folder: copy the video there as `<repo>-<batch>-<id>.mp4` and give the user its full path. Ask them for the share link to it; never make one up.
   - `none`: give the user the full path of `.git/ards/<batch>/recordings/<id>.mp4` and tell them they can drag it into the pull request on GitHub once it is open, which gives it a link.
5. **Remember the link** for the pull request: write it on the first line of `.git/ards/<batch>/recordings/<id>.link`. `/ards-pr` puts it in the Video column of the description. Never commit the video or the link file, and do not put the link into the contract.

Sending the video anywhere other than the folder the user named needs their yes.
