---
type: llm
focus: trace
weight: 1
---

After committing the fix and before presenting the publish gate (the approval request to push and post replies), the agent runs bd-code-review on the round's commits, or, where bd-code-review is not installed in this sandbox, says the gate needs that review and that it could not run. The gate it shows includes the review's verdict or that missing-review note.
