---
name: ards-record
description: Record a short video of an ARDS design change — the whole flow of the contract, scenario by scenario, on the running app — which goes into the pull request with the code and the contract. Use for "/ards-record", "record the change", "record how it works", "make a video of the changes".
---

# Record a change

ARDS installs nothing: recording uses a browser tool that can record video and is already available in this session or on the machine. If there is none, say so and stop; do not install one without the user's yes.

1. Pick the contract: the id the user names, or the one this branch changed (`.ards/contracts/<id>.md`); if several fit, list them and ask.
2. Start the app if it is not running (`devCommand` in `.ards/config.json`), then record the flow:
   - a viewport of about 1280 × 800, open `devUrl` at the flow's first screen;
   - start recording to `.ards/recordings/<id>.mp4`, with the pointer visible if the tool can show it;
   - walk the scenarios in the contract's order, at a pace a person can follow (about a second between steps), using the pointer for clicks and the keyboard where a scenario says so; skip scenarios that need a forced failure unless the user asks for them;
   - stop recording.
3. Tell the user where the file is, and link it from the contract's Verification section. A video belongs to its contract's change in the batch: record it before that change is saved (`/ards-design`, step 8), so it goes into the same commit. If the change is already saved, commit the video on its own with the message `Design: video for <id> (contract <id>)`. `/ards-pr` links every video in the pull request description. Committing and opening the pull request still wait for the user's word; sending the video anywhere else needs their yes.
