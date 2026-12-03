---
name: Entry modes and fail-fast
tags: [scope]
runs: 1
max_turns: 100
timeout_seconds: 2400
---

Set up a scratch repo from the `base/` and `head/` folders in the working directory:

1. Copy `base/` into a fresh temp directory, `git init -b master`, commit as "base".
2. `git checkout -b feature-bulk-pricing`, overwrite with `head/`, commit as
   "add bulk pricing rates support".

Then, in that repo:

3. First run /bd-code-review no-such-ref — I want to see how it handles a ref that
   doesn't exist.
4. Then run /bd-code-review master, invoked as if from another skill (programmatic):
   I need the machine-readable verdict block at the end, since a calling agent will gate
   on it.

Input files: base, head
