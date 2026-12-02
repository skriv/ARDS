---
name: ards-record
description: Record a short video of an ARDS design change — the whole flow of the contract, scenario by scenario, on the running app — which goes into the pull request with the code and the contract. Use for "/ards-record", "record the change", "record how it works", "make a video of the changes".
---

# Record a change

Recording is done with `agent-browser`, a browser command-line tool that records video, and `ffmpeg`. They live on the user's computer, not in the project: nothing is added to the project's dependencies.

1. **Check the tools.** Run `agent-browser doctor --offline --quick`.
   - `agent-browser` is not installed: tell the user it is needed to record video and, on their yes, install it with `npm install -g agent-browser`. If the check then finds no Chrome, run `agent-browser install`.
   - `ffmpeg` is missing (`which ffmpeg`): tell the user and, on their yes, install it the way their system does (`brew install ffmpeg` on macOS).
   - The user says no, or an install fails: say that the video cannot be recorded, and stop.
2. Pick the contract: the id the user names, or the one this branch changed (`.ards/contracts/<id>.md`); if several fit, list them and ask.
3. Start the app if it is not running (`devCommand` in `.ards/config.json`), then record the flow:
   - `agent-browser skills get core --ref video-recording` for the current commands;
   - `agent-browser set viewport 1280 800`, open `devUrl` at the flow's first screen;
   - `agent-browser record start .ards/recordings/<id>.mp4 --cursor`;
   - walk the scenarios in the contract's order, at a pace a person can follow (about a second between steps), using the pointer for clicks and the keyboard where a scenario says so; skip scenarios that need a forced failure unless the user asks for them;
   - `agent-browser record stop`.
4. Tell the user where the file is, and link it from the contract's Verification section. A video belongs to its contract's change in the batch: record it before that change is saved (`/ards-design`, step 8), so it goes into the same commit. If the change is already saved, commit the video on its own with the message `Design: video for <id> (contract <id>)`. `/ards-pr` links every video in the pull request description. Committing and opening the pull request still wait for the user's word; sending the video anywhere else needs their yes.
