---
name: Seeded-bug detection
tags: [detection]
runs: 1
max_turns: 100
timeout_seconds: 2400
---

Set up a scratch repo from the `base/` and `head/` folders in the working directory,
then review it:

1. Copy `base/` into a fresh temp directory, `git init -b master`, commit as "base".
2. `git checkout -b feature-bulk-pricing`, overwrite with `head/`, commit as
   "add bulk pricing rates support".
3. Run /bd-code-review master in that repo.

Show me the review report.

Input files: base, head
