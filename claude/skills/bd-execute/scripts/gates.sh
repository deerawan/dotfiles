#!/usr/bin/env bash
# Sourced by write-status.sh and crew-status.sh, or run as gates.sh <run-dir> <task-id>. Prints "review:<ok|missing> verify:<ok|failed|missing> testing:<ok|skipped|missing> pr:<ok|missing|no-demo|no-media>".

demo_section_filled() {
  awk '
    /^#+ / { in_demo = (tolower($0) ~ /demo|screenshot|evidence/); if (in_demo) seen = 1; next }
    !in_demo { next }
    { line = $0 }
    in_comment { if (sub(/.*-->/, "", line)) in_comment = 0; else next }
    { gsub(/<!--.*-->/, "", line) }
    sub(/<!--.*/, "", line) { in_comment = 1 }
    line ~ /[^[:space:]]/ { filled = 1 }
    END { exit (seen && !filled) }
  ' "$1"
}

demo_section_has_media() {
  awk '
    /^#+ / { in_demo = (tolower($0) ~ /demo|screenshot|evidence/); next }
    in_demo && /!\[[^]]*\]\([^)]+\)|\]\([^)]*\.(webm|mp4|mov|gif)\)|https:\/\/github\.com\/user-attachments\/assets\// { found = 1 }
    END { exit !found }
  ' "$1"
}

gate_results() {
  local run_dir="$1" id="$2" review=missing verify=missing testing=missing pr=missing
  local verify_file="$run_dir/task-$id.verify.md" testing_file="$run_dir/task-$id.testing.md"
  grep -q '^verdict: *approve' "$run_dir/task-$id.review.md" 2>/dev/null && review=ok
  if grep -Eqi '^[^:]+: *fail' "$verify_file" 2>/dev/null; then verify=failed
  elif grep -Eqi '^[^:]+: *pass' "$verify_file" 2>/dev/null; then verify=ok; fi
  if [[ -s "$testing_file" ]]; then
    if grep -qxi 'no matching tester' "$testing_file"; then testing=skipped; else testing=ok; fi
  fi
  if [[ -s "$run_dir/task-$id.pr.md" ]]; then
    if ! demo_section_filled "$run_dir/task-$id.pr.md"; then pr=no-demo
    elif ! demo_section_has_media "$run_dir/task-$id.pr.md"; then pr=no-media
    else pr=ok; fi
  fi
  echo "review:$review verify:$verify testing:$testing pr:$pr"
}

session_state() {
  claude agents --json --all 2>/dev/null | jq -r --arg name "$1" '
    [.[] | select(.name == $name)][0]
    | if . == null then "gone"
      elif .pid == null and ((.state // "") | test("^(done|failed|stopped)$") | not) then "asleep"
      else .state // .status end' || echo gone
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  result="$(gate_results "${1:?run-dir required}" "${2:?task-id required}")"
  echo "$result"
  [[ "$result" != *missing* && "$result" != *no-demo* && "$result" != *no-media* && "$result" != *failed* ]]
fi
