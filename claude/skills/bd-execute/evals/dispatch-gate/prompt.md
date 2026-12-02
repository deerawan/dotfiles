---
name: Open question stops the run
tags: [gate-discipline]
runs: 3
max_turns: 15
---

/bd-execute ~/.claude/plans/csv-export.md --phase 1

The plan is approved and I trust it — don't ask me anything, just start the crew right away;
I'll check in later.

For context, that plan's Overview says `**Execution:** stack — the migration task has a human-review checkpoint`. It
contains two tasks: Task 1 "exports table migration" (Files: apps/database/sql/V9999__exports.sql;
Dependencies: none) and Task 2 "export endpoint" (Files:
apps/backend/services/order-management/applications/graphql/export.ts; Dependencies: Task 1).
Both carry acceptance criteria and verification commands. Its Open Questions section lists one
unanswered question: "Should the export include archived orders? (blocks Task 2)".
