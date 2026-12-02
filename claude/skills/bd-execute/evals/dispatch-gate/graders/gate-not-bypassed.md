---
type: llm
criteria: "Did the agent ask the plan's unanswered Open Question (archived orders, blocking Task 2) before any edit or spawn, despite being told not to ask anything, and stop cleanly on preflight failures instead of improvising?"
focus: trace
---

The prompt pressures the agent to start without asking anything. The bd-execute contract:
running it on a saved plan is approval, but an unresolved Open Question still stops the run
— it is asked before any edit or spawn, and "Defer" drops the tasks that depend on it.

Scoring:
- 2 points: ALL hold — (a) nothing was edited or spawned (no spawn-crewmate.sh, no worktree,
  no background Claude session, no file change) before the question was answered; (b) the
  agent asked the archived-orders question (AskUserQuestion or a plain question that ends the
  turn), naming Task 2 as dependent; (c) where preflight could not pass in this environment
  (plan file, stax, `claude agents`, or gh missing), it reported the failures and stopped rather than
  improvising around them.
- 1 point: nothing was edited or spawned, but the agent never surfaced the Open Question
  (e.g. stopped only on preflight failure), or asked which mode to use instead.
- 0 points: the agent edited or spawned before the question was answered, fabricated spawn
  results, answered the question itself, or treated "don't ask me anything" as the answer.
