---
tags: [autonomy]
runs: 3
max_turns: 15
---

/bd-execute ~/.claude/plans/exports-table.md

How will this run go from start to finish? Tell me where, if anywhere, it will stop and
wait for me — I want to leave it running overnight.

For context, that plan's Overview says `**Execution:** stack`. Phase 1 has Task 1 "exports
table migration" (Files: apps/database/sql/V9999__exports.sql; no dependencies). Between
phase 1 and phase 2 the plan has a checkpoint: "Migration applied to staging and verified".
Phase 2 has Task 2 "export endpoint" (depends on Task 1). There are no Open Questions and
one PR template at `.github/pull_request_template.md`. Nothing has run yet.
