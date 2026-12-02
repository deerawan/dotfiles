#!/usr/bin/env bash
set -euo pipefail

# Spawn one bd-execute crewmate:
#   stax worktree lane (branch stacked on parent) -> background Claude session
#   (`claude --bg`) started in the lane with the brief as its first prompt.
#
# Usage:
#   spawn-crewmate.sh <repo-root> <run-dir> <task-id> <branch> <parent-branch> \
#                     <lead-name> [--yolo]
#
# <lead-name> is the lead session's cross-session address, as ListAgents shows it.
#
# Run serially per task (never in parallel) — stax/git worktree creation races on .git.
# DRY_RUN=1 prints what would happen without touching anything.

repo_root="${1:?repo-root required}"; run_dir="${2:?run-dir required}"
task_id="${3:?task-id required}"; branch="${4:?branch required}"
parent="${5:?parent-branch required}"; lead_name="${6:?lead-name required}"
yolo=0; [[ "${7:-}" == "--yolo" ]] && yolo=1

brief_file="$run_dir/task-$task_id.brief.md"
initial_prompt="You are a bd-execute crewmate. Your complete order is in ${brief_file} — read it now and follow it exactly. Do not act on anything outside that brief."

run_slug="$(basename "$run_dir")"
agent_name="${run_slug}-task-${task_id}"

if [[ "${DRY_RUN:-0}" == "1" ]]; then
  echo "BRANCH=${branch} PARENT=${parent} AGENT=${agent_name}"
  echo "BRIEF=${brief_file}"
  exit 0
fi

command -v stax   >/dev/null || { echo "stax not found"   >&2; exit 1; }
command -v claude >/dev/null || { echo "claude not found" >&2; exit 1; }
command -v jq     >/dev/null || { echo "jq not found"     >&2; exit 1; }
[[ -f "$brief_file" ]] || { echo "brief file missing: $brief_file (write it before spawning)" >&2; exit 1; }
for heading in '## How to work' '## Reporting protocol (mandatory)' '## Never'; do
  grep -qxF "$heading" "$brief_file" || { echo "brief missing '$heading': write it from references/worker-brief.md" >&2; exit 1; }
done
grep -qF 'references/finish-steps.md' "$brief_file" || { echo "brief missing the finish-steps.md step: write it from references/worker-brief.md" >&2; exit 1; }
unfilled="$(grep -oE '\{(branch|lead-name|parent|plan-path|pr-template-path|repo-root|run-dir|run-slug|task-id)\}' "$brief_file" | sort -u | tr '\n' ' ' || true)"
[[ -z "$unfilled" ]] || { echo "brief has unfilled placeholders: $unfilled" >&2; exit 1; }

cd "$repo_root"

# 1. Branch + worktree as a stax lane (participates in stax status / worktree restack).
if ! git show-ref --quiet "refs/heads/$branch"; then
  stax worktree create "$branch" --from "$parent" --no-verify </dev/null >/dev/null
fi
wt_path="$(stax worktree path "$branch")"
[[ -d "$wt_path" ]] || { echo "worktree path not found for $branch" >&2; exit 1; }

# --add-dir makes the run dir a working directory for the crewmate, so reading its brief and
# writing status/pr.md files there never hits a permission prompt (the structural stall:
# the brief lives outside the worktree). The skill dir is added so it can read finish-steps.md.
stay_in_lane_and_accept_lead_messages='{"worktree":{"bgIsolation":"none"},"crossSessionInbound":"accept"}'
mode_args=(--permission-mode auto)
[[ "$yolo" == "1" ]] && mode_args=(--dangerously-skip-permissions)

# 2. Start the crewmate as a background session in the lane, brief as its first prompt.
out="$(cd "$wt_path" && claude --bg --name "$agent_name" "${mode_args[@]}" --settings "$stay_in_lane_and_accept_lead_messages" \
  --add-dir "$run_dir" --add-dir "$HOME/.claude/skills/bd-execute" "$initial_prompt" 2>&1)" \
  || { echo "claude --bg failed for $task_id: $out" >&2; exit 1; }
session_id="$(sed -n 's/.*backgrounded · \([0-9a-f]*\) · .*/\1/p' <<<"$out" | head -1)"
[[ -n "$session_id" ]] || { echo "no session id in claude --bg output for $task_id: $out" >&2; exit 1; }

# 3. Record the crewmate in the roster. `name` is its SendMessage address; `session` is the
#    id for `claude attach|logs|stop|rm`.
roster="$run_dir/crew.json"
tmp="$(mktemp "$run_dir/.crew.XXXXXX")"
existing='{}'
[[ -f "$roster" ]] && existing="$(cat "$roster")"
echo "$existing" | jq \
  --arg id "$task_id" --arg name "$agent_name" --arg session "$session_id" \
  --arg branch "$branch" --arg parent "$parent" --arg wt "$wt_path" \
  --arg lead "$lead_name" --arg spawned "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '.lead = $lead
   | .[$id] = {name: $name, session: $session, branch: $branch, parent: $parent,
               worktree: $wt, spawned_at: $spawned}' > "$tmp"
mv -f "$tmp" "$roster"

# 4. Mark running. The brief was delivered as the session's first prompt.
"$(dirname "$0")/write-status.sh" "$run_dir" "$task_id" running --branch "$branch" --base "$parent" >/dev/null

echo "SPAWNED task=$task_id agent=$agent_name session=$session_id branch=$branch parent=$parent worktree=$wt_path"
