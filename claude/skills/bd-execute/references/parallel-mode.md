# Stack mode (crew)

The full crew execution flow, entered from SKILL.md Step 3 when the plan's Execution is
**`stack`**. You are the **lead**: you dispatch, supervise, communicate, and submit the
stack. **You never edit code, merge, or rebase.** Merging is the human's job; code is the
crewmates' job.

## Contents

- Run-dir state and formats
- Crew setup, when Execution is `stack` (crew preflight + phase file)
- Step 4: Write briefs, spawn the wave
- Step 5: Supervise
- Step 6: Advance waves
- Step 7: Submit the stack
- Next phase
- Step 8: Write back and report
- Retiring a merged lane
- Status report — on demand
- Checkpoint and resume
- If a lower PR changes after review
- Before reporting done (checklist)

## Run-dir state and formats

Run state lives in `<run-dir>` = `~/.claude/bd-execute/<plan-slug>/`. The plan file stays the
source of tasks; the run dir is execution state only, split so a run never loads more than it
needs:

```text
<run-dir>/
├── EXECUTION.md              ← index ONLY (≤ ~25 lines) — always read
├── phases/phase-<N>.md       ← that phase's frozen map + report — read only for that phase
├── crew.json                 ← roster (lead address; per task: agent name, session id, worktree, spawned_at)
├── CHECKPOINT.md             ← ephemeral handoff for a context clear; deleted on resume
├── task-<id>.brief.md        ← each crewmate's order
├── task-<id>.inbox/          ← lead→crewmate steers: NNN.msg + handled/ (mv = ack)
├── task-<id>.status          ← each crewmate's ground truth
├── task-<id>.verify.md       ← unit/lint/typecheck results, one "<check>: pass|fail — <command>" per line
├── task-<id>.pr.md           ← each crewmate's PR body; one-shot, dead once posted (Step 7.2)
└── task-<id>.testing.md      ← full tester report, verbatim; kept OUT of the PR body
```

`EXECUTION.md` carries run-wide facts and one line per phase — never a branch table:

```markdown
# bd-execute — <plan-slug>

Plan: <plan path>
Repo: <repo root> · Workspace: <id> · Lead: <lead agent name>
PR template: <path or none>

| Phase | Started | Tasks | State | Detail |
|---|---|---|---|---|
| 1 | 2026-08-12 | 3 | complete | phases/phase-1.md |
| 2 | 2026-08-12 | 4 | in progress | phases/phase-2.md |
```

**Read `EXECUTION.md` always; read a `phases/phase-<N>.md` only when working that phase** —
except when computing a stack parent that lives in an earlier phase, where the branch column
of that phase's file is the lookup. Never load every phase file "for context".

## Crew setup, when Execution is `stack` (crew preflight + phase file)

Once per run, first run the deferred **(crew)** preflight from SKILL.md Step 1 — Step 1.1
stax and Step 1.2 lead address. Then, for each phase, **before
spawning anything**, write `<run-dir>/phases/phase-<N>.md`:

```markdown
# Phase <N> — <name>

Started: YYYY-MM-DD · Cap: <N> · Mode: <auto|yolo> · Step: <on|off>

| Task | Branch | Parent | Wave |
|---|---|---|---|
| 2 | abc-123-export-endpoint | abc-123-exports-table | 2 |

## Report
<!-- appended at Step 8: PR urls, blocked, stuck, minor findings -->
```

…and add/refresh this phase's one-line row in `EXECUTION.md` (creating that file with the
run-wide header on the first phase). Branch names and parents are **frozen** at this moment,
for every wave — including waves not yet spawned. Derivation (SKILL.md Step 2) happens once per
phase; after that, the phase file is the only source of the map.

## Step 4: Write Briefs, Spawn the Wave

For each task in the current wave (respect `--cap`; sub-batch if larger):

1. Write `<run-dir>/task-<id>.brief.md` from [worker-brief.md](worker-brief.md). Paste the plan
   task, Global Constraints, and the behaviour scenarios whose `Demonstrable after` names
   this task **verbatim** — the crewmate has zero context.
2. Spawn **serially** (worktree creation races on `.git`):
   ```
   ~/.claude/skills/bd-execute/scripts/spawn-crewmate.sh <repo-root> <run-dir> <task-id> \
     <branch> <parent> <lead-name> [--yolo]
   ```
   The script creates the stax lane, starts a background Claude session in it (`claude --bg`)
   with the brief as its first prompt, records the roster, and marks the task `running`. Verify each `SPAWNED` line; a failed
   spawn stops dispatch (don't spawn the rest of the wave on top of an inconsistent state).
3. Spawn time lands in `crew.json` as `spawned_at` automatically — read stuck-detection
   times from there, never from memory, so a context clear can't lose them.

## Step 5: Supervise

Two channels, and the status file always wins:

- **Push:** crewmates message you (`SendMessage` to `<lead-name>`, `bd-execute[...]: ...`)
  when they finish, block, hit a `DEVIATION` that affects the plan or a sibling, or see their
  PR merge. Treat these as events, not truth — re-read the status file (or re-verify with
  `gh`/`git`) before acting.
- **Poll:** wait with a Monitor until-loop, every 60s:
  `~/.claude/skills/bd-execute/scripts/crew-status.sh <run-dir> <id...>` — exit 0 = wave
  settled. Each line is `id file-state session-state inbox:<unhandled>` plus the gate fields
  (session-state from `claude agents --json --all`: `working`, `blocked`, `done`, `failed`,
  `stopped`; `asleep` when it has no process and isn't finished; `gone` when not listed).

**Steering inbox — every message you send a crewmate goes through it, never inline in a
`SendMessage`.** Content in a message is gone if delivery fails; a file is not:

```
~/.claude/skills/bd-execute/scripts/inbox-send.sh <run-dir> <task-id> "<message>"
```

writes `<run-dir>/task-<id>.inbox/NNN.msg` durably and prints a constant `DOORBELL:` line
("you have mail"). Ring it: `SendMessage` the doorbell text, and nothing else, to the
crewmate's `name` from `crew.json`. The crewmate acts on each message and acks it by mv-ing it into `handled/`.
Because the doorbell carries no content, re-ringing is free — a duplicate is a no-op. When
a poll shows `inbox:` non-zero while the agent sits idle, re-ring
(`inbox-send.sh --ring <run-dir> <task-id>`, then `SendMessage` the doorbell) instead of re-sending; unhandled
mail on a `gone` agent is a contradiction — report STUCK.

Interventions (the only ones):

- `blocked` status → read the note; if you can answer from the plan/codebase, log the answer
  as an `execute:answer` row (you are deciding for the operator), then send ONE
  order through the inbox: `inbox-send.sh <run-dir> <id> "<answer>. Resume
  your brief."`, then ring it — the crewmate rewrites its own status. Only a question the
  plan and codebase can't settle goes to the human: relay it verbatim, batched with any
  other open ones into one question (`AskUserQuestion`, or a plain question in the CLI), and
  keep supervising the rest of the wave while it waits.
- **`DEVIATION` report** → a crewmate found something that breaks someone else's
  assumptions, and it is still working. You are the only one who can see the blast radius,
  so triage it the moment it arrives:
  1. **Who else is affected?** Check the phase file for tasks whose brief consumes what
     changed, or whose `Files:` list includes the file that moved.
  2. **Running siblings** → relay it immediately and specifically, through each sibling's
     inbox: `inbox-send.sh <run-dir> <their-id> "task <id> changed <what> to
     <new shape>. Re-check your work against it before reporting done."` A sibling coding
     against a signature that no longer exists is the failure this whole channel exists to
     prevent.
  3. **Unspawned tasks** → fix the brief before it is written; if the plan task itself is now
     wrong, note the divergence in the phase file so it doesn't get re-derived later.
  4. **Scope re-cut.** Work that landed in the wrong task *within this phase* → re-cut it
     yourself: give it to the task whose `Files:` or acceptance criteria cover it, tell both
     crewmates through their inboxes, and log an `execute:recut` row. Work belonging to a
     later phase, or a defect outside every task's scope → don't build it; list it under
     `Follow-ups:` in the report.
  5. **Record it** in the phase file's Report and in `CHECKPOINT.md` (a deviation you only
     hold in context is lost on the next clear), and as an `execute:deviation` row in the
     decision log naming who you relayed it to.

  Never sit on a relay to "batch" it — the cost of a deviation is proportional to how long a
  sibling keeps building on the stale assumption.
- session-state `blocked` (permission prompt — auto mode still asks for actions outside its
  allowlist) → tell the user to answer it with `claude attach <session>` (id from
  `crew.json`); never approve on their behalf.
- Running > 30 min past spawn with the session not `working`, or file-state/session-state
  contradictions (e.g. `running` but agent `gone`) → nudge first: re-ring its doorbell
  (`inbox-send.sh --ring`, then `SendMessage`); a message also wakes an `asleep` session.
  Still no progress one poll later → report STUCK in chat with the tail of
  `claude logs <session>`. **Never kill a crewmate** — the human decides.
- `done` without commits on the branch (`git log <parent>..<branch>` empty) → treat as STUCK.
- **PR merged → retire the lane** (procedure: *Retiring a merged lane*, below). Two ways
  you learn this, and either one starts that procedure:
  - **The crewmate tells you** — it babysits its own PR, so it sees the merge first and
    messages `task <id> MERGED on <branch> — worktree clean|DIRTY`. This is the normal path
    and costs no polling.
  - **You notice on a poll** — `gh pr view <branch> --json state,mergedAt` for tasks with
    PRs, whenever you're already polling a wave. Covers crewmates that died or were closed.

  Merges usually land after Step 8, when you are idle and polling nothing — so the crewmate
  report is what keeps retirement working past the end of the run. Stay reachable: keep the
  lead name claimed while any PR from this run is open (released in Step 8.4).

## Step 6: Advance Waves

When the wave settles: `blocked` tasks halt their transitive dependents (mark them blocked
with "upstream <id> blocked" and exclude from later waves); independent branches continue.
Compute the next wave (dependencies all `done`) and return to Step 4 — children fork from the
just-committed parent branch, which already exists locally.

Under `--step`, pause here: report the settled wave (per-task outcome, diffstat per branch)
and confirm via `AskUserQuestion` before dispatching the next wave. An unambiguous yes
proceeds; anything hedged is a no — revise per the feedback and ask again.

## Step 7: Submit the Stack

When no runnable tasks remain in the phase:

1. From each leaf branch of the phase's stack (in the main worktree):
   `stax checkout <leaf> && stax stack submit --draft --no-prompt --yes --no-template`.
   This pushes every branch and opens/updates linked draft PRs bottom-up. `--no-template` is
   deliberate and load-bearing: step 2 posts a body only into an empty one, so a stub
   pre-filled here would read as a body and make step 2 skip the task — stranding the empty
   template on the PR instead of the crewmate's `<run-dir>/task-<id>.pr.md`.
2. Apply the crewmates' bodies **for every task** (this is what puts the template shape on
   the PR, not stax): follow [finish-steps.md](finish-steps.md) "Post the PR body" with
   `<pr>` = `<branch>`, `<body>` = `<run-dir>/task-<id>.pr.md`, `<recordings>` = the
   crewmate's `<worktree>/.playwright-cli/recordings/`, `<parent>` = its parent branch.
   A task with no `pr.md` gets its body written by you from its status file and plan task —
   never leave a PR with an empty body.
3. Verify: `stax ll` shows a PR per branch, each PR's base is its parent branch (trunk for
   roots), all drafts, and every PR body carries the repo template's headings — including
   any HTML comment markers CI depends on. Fix any that don't with `bd-pr`, working from the
   body fetched off the PR — never by re-applying `pr.md`, which would revert hand edits.
4. **Hand each PR back to its author to babysit.** Only now — the crewmate's session is still
   in its own lane, so it is the cheapest place to fix CI. For each task with a PR,
   send the babysit order through its inbox:
   ```
   inbox-send.sh <run-dir> <task-id> "Your PR is open: <pr-url>. Run /babysit-pr (or, if that
   skill isn't in your session, poll gh pr checks and fix failures) and keep watching it.
   You may now commit AND PUSH fixes to <branch> — lifted for your own branch only. Still
   never merge, never rebase onto trunk, never touch another branch or re-target the PR
   base; don't guess on review feedback that changes intent — ask <lead-name>. Report to
   <lead-name> when it is green. When gh pr view shows MERGED: verify git status
   --porcelain is empty, message <lead-name> 'bd-execute[<run-slug>]: task <id> MERGED on
   <branch> — worktree clean, ready to retire' (or '— worktree DIRTY: <what>'), then stop —
   never delete your own worktree, branch, or session; the lead retires the lane."
   ```
   then ring it.
   Skip a task whose agent is `gone` (report it instead — the human can re-open the lane) or
   whose PR failed to open.

## Next phase

Without `--phase`, after Step 7 run Step 8.1–8.2 for this phase, then take the next phase with
unexecuted tasks:

- A **gate** checkpoint precedes it (SKILL.md Step 0.5) → stop: run Step 8.3–8.4 with
  `Next:` naming the gate. The operator's next `/bd-execute <plan>` starts past it.
- A **pending** checkpoint precedes it → carry its checks to the report's `Pending checks:`
  and go on. The next phase stacks on this phase's unmerged branches.
- Loop to SKILL.md Step 2 for that phase, then write its phase file and
  `EXECUTION.md` row (*Crew setup*) and continue at Step 4. **Never re-run SKILL.md Step 1** for a
  later phase of the same run.
- A phase N PR that changes (CI fixes, review) under phase N+1 children → *If a lower PR
  changes after review*.

With `--phase N`, or once no phase remains, go to Step 8.

## Step 8: Write Back and Report

1. Annotate each executed task in the plan (bd-ticket's write-back style — surgical,
   idempotent, no body rewording): `**Branch:** <branch>` and `**PR:** <url>` (or
   `**PR:** none — blocked: <note>`) under the task heading, and append one Revision History
   line for the run.
2. Fill the phase file's `## Report` section (PR url per task, blocked, stuck, minor
   findings) and set this phase's `State` in the `EXECUTION.md` index row to `complete` (or
   `partial — N blocked`). The index stays one line per phase.
3. Report, one block per phase this run executed:
   ```
   Phase <N> — <name>
   Stack (merge bottom-up):
     1. task <id>  [#<num>](<pr-url>)   base <parent>  head <branch>
     ...
   Blocked: <id> — <note>
   Stuck:   <id> — <state> since <time>
   Pending checks: <checkpoint checks not yet run — e.g. "human review of phase 1 PRs"> (or `none`)
   Follow-ups: <out-of-scope work found, not built> (or `none`)
   Minor findings: <collected from status files>
   Decisions: <the decision log's one-line summary and path>
   Babysitting: <task-id list> — each crewmate is watching its own PR and will report
   back; it pauses for you on review decisions, and reports the merge when it lands.
   Sessions left running: <task-id list> — each lane stays until you approve retiring it, which
   I'll offer as soon as its PR merges.
   Retired this run: <task-id list — approved and removed> (or `none`)
   Next: <the stopping gate's text, "phase N+1 ready: /bd-execute <plan>" under --phase, or "plan complete">
   ```
4. Leave crew sessions and lanes in place — they're the review surface until each PR merges, at
   which point *Retiring a merged lane* reclaims them one task at a time. Bulk cleanup is
   offered, never done.

   **Keep this session alive while any PR from this run is open** — its name is the address
   crewmates use to report their merges. Don't rely on those messages alone: start a
   Monitor until-loop that runs `crew-report.sh <run-dir>` every 20 min, and ends when the
   report shows no `Draft` or `Active` PR state. A 🔁 row starts *Retiring a merged lane*, which still asks
   before removing anything. If you must leave, write `CHECKPOINT.md`; the next lead
   re-announces its address on resume.

## Retiring a merged lane

A crewmate's merge message is an event, not proof. Per merged task:

1. **Verify** — `gh pr view <branch> --json state` is `MERGED`, and
   `git -C <worktree> status --porcelain` is empty.
2. **Ask before removing anything.** Deleting a worktree and branch is irreversible, so it
   is the human's call, every time — never automatic. Batch all merged tasks into one
   `AskUserQuestion` (Retire / Keep, per task or all-at-once), showing exactly what goes:
   ```
   Task 1 — search index view · PR merged
     worktree ~/.stax/worktrees/<repo>/feat-1234-search-index (clean)
     branch   feat-1234-search-index
     session  <run-slug>-task-1
   ```
   A **dirty worktree is not offered for retirement** — report what's uncommitted and let
   the human deal with it. `Keep` leaves everything in place; ask again next status.
3. **On approval**, per approved task, in this order:
   - `inbox-send.sh <run-dir> <task-id> "PR merged — stand down; I'm stopping this
     session."` — a durable record; don't wait for the ack, stopping is the enforcement —
     then `claude stop <session>` and `claude rm <session>` (id from `crew.json`).
   - `stax worktree remove <branch> --delete-branch` — removes the lane and the local
     branch. Without `--delete-branch` the branch lingers and later runs may mistake it
     for live work.
   - Re-point any **unspawned** child whose frozen parent was this branch to the parent it
     collapses to (trunk, or the nearest unmerged ancestor); note the change in the phase
     file. Children already spawned keep their base — their PRs re-target on GitHub when
     the base merges; do not rewrite their branches.
   - Record it: set the task's row in the phase file to `retired` and drop its entry from
     `crew.json`.
4. Tasks the human declined stay `merged` in the phase file, lane intact.

Only **merged** PRs are ever offered — a closed-unmerged PR keeps its lane until the human
says otherwise. Never run `stax sync`'s bulk branch deletion to achieve this; retire lanes
one task at a time, so a surprise never takes a branch you still need. If you find yourself
in a fresh session with lanes still around, run this procedure over `crew.json` once.

## Status report — on demand

Whenever the user says "status" or "crew status" (or asks how the run is going), run
`~/.claude/skills/bd-execute/scripts/crew-report.sh <run-dir>` and print its output verbatim
— nothing else unless they asked for more. It reads the phase file, status files, proof
files, `crew.json`, `gh` and `claude agents` fresh, so never rebuild the table from memory.

- **Order:** bottom-up by stack position — the top row merges next.
- **Review / Verify / Tester / PR body:** from `task-<id>.review.md`, `.verify.md`,
  `.testing.md`, `.pr.md`. Tester ⏭️ = no matching tester; PR body ⚠️ = Demo section empty.
- **PR state / Approval:** from `gh pr view <branch>`.
- **Footer** only when there's something to say: 🟥 blocked or stuck (running ≥
  `STUCK_MINUTES`, default 30, with the agent idle or gone), ⏭️ skipped tester, ❌ done with a
  failed gate (marked done outside `write-status.sh` — send it back), 🔁 merged lane still in
  `crew.json`.
- No run-dir arg: it uses the only run under `~/.claude/bd-execute/`; with several it lists
  them and exits 2 — ask which.

**Every `Merged` row triggers the retirement question** — run *Retiring a merged lane*
(above) over the merged rows.

## Checkpoint and resume

Clearing the lead's context loses supervision, not progress — crewmates are separate live
sessions and keep working. The checkpoint format, its rules, and the full resume procedure
live in [checkpoint-resume.md](checkpoint-resume.md). **Read that file the moment any of these
happen:**

| Trigger | Who fires it |
|---|---|
| The user says "checkpoint", "I'm clearing context", "/clear soon", "compact", "pause this" | user, mid-run — write it, confirm in one line, then wait |
| `/bd-execute <plan> --checkpoint` | user, from a session that lost the thread — re-read the run dir, write it, stop |
| Right after answering a blocked crewmate, relaying a deviation, or putting a question to the human | you, automatically |
| Before any wait longer than a poll cycle (a wave in flight, `--step` pause, babysitting) | you, automatically |
| Resuming: `<run-dir>` has settled status files or a `CHECKPOINT.md` | you, at SKILL.md Step 1.5 |

## If a lower PR changes after review

Not this skill's loop, but the one-liner the user needs: fix on the lower branch, then
`stax worktree restack` (restacks every lane) and `stax stack submit` to update the PRs.

## Before reporting done

- [ ] `phases/phase-<N>.md` written (frozen branch map for ALL waves) and the `EXECUTION.md`
      index row added/refreshed — both before the phase's first spawn
- [ ] Crew preflight ran once; without `--phase`, every remaining phase ran, stopping only at a
      gate checkpoint; pending checkpoints carried to `Pending checks:`
- [ ] Briefs written with the plan task pasted verbatim
- [ ] Every selected task settled (`done`/`blocked`) with a consistent branch state
- [ ] Stack submitted: PR per done-task, drafts, bases = parents; bodies applied from
      `task-<id>.pr.md`, each word-counted and shorter than its diff; each live crewmate
      handed its PR to babysit
- [ ] Plan annotated (Branch/PR per task + Revision History); phase file's Report filled and
      the index row's State updated; report includes blocked, stuck, and minor findings —
      not just successes
