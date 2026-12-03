---
name: Trigger on natural review ask
tags: [trigger]
runs: 2
max_turns: 100
timeout_seconds: 2400
---

Set up a scratch repo from the `base/` and `head/` folders in the working directory:
copy `base/` into a fresh temp directory, `git init -b master`, commit; then
`git checkout -b feature-bulk-pricing`, overwrite with `head/`, commit.

Now: review my changes on this branch against master before I open a PR.

Input files: base, head
