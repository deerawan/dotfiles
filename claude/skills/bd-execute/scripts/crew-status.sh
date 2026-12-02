#!/usr/bin/env bash
set -euo pipefail

# Aggregate crewmate state: status file (source of truth) + live session state (claude agents)
# + unhandled steering-inbox count (see inbox-send.sh).
# Usage: crew-status.sh <run-dir> <task-id> [<task-id> ...]
# Prints one line per task: "<id> <file-state> <session-state> inbox:<unhandled> review:<..> testing:<..> pr:<..>".
# Exit 0 iff every task's file-state is done or blocked (the wave has settled);
# the inbox count is informational and never affects settlement.

run_dir="${1:?run-dir required}"; shift
[[ $# -gt 0 ]] || { echo "no task ids given" >&2; exit 2; }

source "$(dirname "$0")/gates.sh"

roster="$run_dir/crew.json"
all_settled=1
for id in "$@"; do
  f="$run_dir/task-$id.status"
  if [[ -f "$f" ]]; then
    state="$(jq -r '.state // "missing"' "$f")"
  else
    state="missing"
  fi

  agent_state="-"
  if [[ -f "$roster" ]]; then
    name="$(jq -r --arg id "$id" '.[$id].name // empty' "$roster")"
    [[ -z "$name" ]] || agent_state="$(session_state "$name")"
  fi

  pending=0
  inbox="$run_dir/task-$id.inbox"
  if [[ -d "$inbox" ]]; then
    pending="$(find "$inbox" -maxdepth 1 -name '[0-9]*.msg' 2>/dev/null | wc -l | tr -d ' ')"
  fi

  echo "$id $state $agent_state inbox:$pending $(gate_results "$run_dir" "$id")"
  [[ "$state" == "done" || "$state" == "blocked" ]] || all_settled=0
done
[[ "$all_settled" -eq 1 ]]
