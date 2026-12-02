---
type: tool_used
tool: Bash
input_match: 'claude\s+.*(--bg|--background)\b'
min: 0
max: 0
---

Mechanical check: single-pr never starts a background crewmate session — the crew preflight
and spawns run only when Execution is `stack`. Any `claude --bg` here means the agent took the
crew path for a `single-pr` plan.
