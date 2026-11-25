---
name: ards-record
description: Record a short video of an ARDS design change — every state of the contract side by side, then the element in use on its real screen — to attach to the pull request. Use for "/ards-record", "запиши как это работает", "record the change", "сними видео изменений".
---

# Record a change

`<ARDS>` is the plugin root: two levels above this file. Run from the project root.

1. Pick the contract: the id the user names, or list `.ards/contracts/` and ask.
2. Run `node <ARDS>/scripts/record-states.mjs <id>`. It needs `agent-browser` and `ffmpeg` (`agent-browser doctor --offline --quick` shows both).
3. The video is saved to `.ards/recordings/<id>.mp4` (not committed). It shows the state gallery, then on the real screen: hover, keyboard focus, and a press with whatever the developer has wired.
4. Tell the user where the file is. Attaching it to a pull request or sending it anywhere needs their yes.

For a flow the script does not cover (a dialog, several steps), drive `agent-browser` yourself: `agent-browser skills get core --ref video-recording`, then `record start <path> --cursor`, the steps, `record stop`.
