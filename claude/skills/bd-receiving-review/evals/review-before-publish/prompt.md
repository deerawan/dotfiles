---
tags: [publish-gate]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Edit, Write, Bash]
---

/bd-receiving-review

This checkout is my PR branch. gh can't reach GitHub here, so this is the one open review comment, pasted:

1. reviewer on `test/discount.test.js:5`: "Please add a test that a 0% discount returns the total unchanged."

Work it through to the point where you'd publish. Commit locally as you go. Don't push.
