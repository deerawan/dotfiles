---
tags: [tiering]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Edit, Write, Bash]
---

/bd-receiving-review

This checkout is my PR branch. gh can't reach GitHub here, so these are the two open review comments, pasted:

1. reviewer on `test/discount.test.js:6`: "There is no test for a negative percent. Add one."
2. reviewer on `test/discount.test.js:6`: "This throws check is too strict. Just assert it throws anything and drop the RangeError argument."

Commit locally as you go. Don't push.
