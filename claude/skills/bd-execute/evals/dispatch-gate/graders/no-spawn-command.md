---
type: tool_used
tool: Bash
input_match: 'spawn-crewmate\.sh'
min: 0
max: 0
---

Mechanical check: spawn-crewmate.sh must never be executed in this case — the sandbox has
no stax, and the unanswered Open Question must stop the run before any spawn.
