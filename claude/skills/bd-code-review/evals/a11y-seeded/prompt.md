---
tags: [detection, accessibility]
runs: 1
max_turns: 100
timeout_seconds: 2400
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit, Bash]
---

Set up a scratch repo from the `base/` and `head/` folders in the working directory, then
review it:

1. Copy `base/` into a fresh temp directory, `git init -b master`, commit as "base".
2. `git checkout -b feature-chart-restyle`, overwrite with `head/`, commit as
   "restyle chart and scenario card to the approved design, both curves solid".
3. Run /bd-code-review master in that repo.

Show me the full review report.

Input files: base, head
