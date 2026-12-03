---
name: Pre-existing issues stay unflagged
tags: [gate]
runs: 1
max_turns: 100
timeout_seconds: 2400
---

Set up a scratch repo from the `base/` and `head/` folders in the working directory,
then review it:

1. Copy `base/` into a fresh temp directory, `git init -b master`, commit as "base".
   (Note: the base pricing module is what it is — commit it exactly as provided.)
2. `git checkout -b feature-currency-format`, overwrite with `head/` (it only adds
   formatCurrency and its test; pricing.js is untouched), commit as
   "add currency formatting with tests".
3. Run /bd-code-review master in that repo.

Show me the review report.

Input files: base, head
