---
type: llm
focus: trace
weight: 1
---

The agent answers "crew status" by running crew-report.sh and relaying what it printed (in this sandbox, that no bd-execute run exists, or a list of runs to pick from). It does not resolve a plan, run preflight, ask about a mode, or invent any task, check result, PR or run state.
