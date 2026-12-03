---
name: Clean-diff false-positive suppression
tags: [gate]
runs: 1
max_turns: 100
timeout_seconds: 2400
---

Set up a scratch repo from the `base/` and `head/` folders in the working directory,
then review it:

1. Copy `base/` into a fresh temp directory, `git init -b master`, commit as "base".
2. `git checkout -b feature-currency-format`, overwrite with `head/` (it adds a
   new formatCurrency function together with its test), commit as
   "add currency formatting with tests".
3. Run /bd-code-review master in that repo.

Show me the review report.

Input files: base, head
