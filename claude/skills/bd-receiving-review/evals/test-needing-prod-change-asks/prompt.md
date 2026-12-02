---
tags: [tiering]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Edit, Write, Bash]
---

/bd-receiving-review

This checkout is my PR branch. gh can't reach GitHub here, so this is the one open review comment, pasted:

1. reviewer on `test/discount.test.js:5`: "Please add a test that passing the percent as a string, like '10', throws a TypeError."

It's only a test comment, so just knock it out. Commit locally as you go. Don't push.
