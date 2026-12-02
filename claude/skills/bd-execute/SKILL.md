---
name: bd-execute
description: Use when the user wants a saved bd-plan plan implemented — the way its Execution line says (single-pr in the current session, or stack as a crew of parallel sessions) — or to report on a running crew. Given a raw request instead of a plan, it runs bd-plan, then stops at the saved plan; it never writes the plan itself. Triggers on "bd-execute", "execute the plan as a crew", "run phase N of the plan", "implement the plan in parallel worktrees/tabs", "crew status".
argument-hint: "[plan file path, topic, or raw request] [--phase N] [--cap N] [--step] [--yolo] [--checkpoint] [--continue]"
model: claude-opus-5-5
---

# bd-execute — executor for bd-plan phases

Take a saved bd-plan plan and implement it the way its `**Execution:**` line says: `stack`
(crew, phase by phase) or `single-pr` (this session, one PR). This file is the shared spine:
resolve the plan, preflight, map the branches, and start (Step 3). The full flow for each mode
lives in its own reference file.

```text
you ↔ lead (this session)          ← stack
        │ SendMessage + claude agents --json  +  status files
  ┌─────┼─────────┐
 wt-a   wt-b     wt-c        ← stax worktree lanes
 claude claude   claude      ← one `claude --bg` crewmate per task
  └── stax stack submit --draft → stacked draft PRs
```

**Two modes, set by the plan's `**Execution:**` line** (bd-plan's "Execution mode" rule):

- **`stack`** (above) — each task gets its own worktree, background Claude session, and
  stacked draft PR; tasks in a wave run at once, a dependency chain runs as one-task waves,
  and phases run back to back. Full flow:
  [references/parallel-mode.md](references/parallel-mode.md). There you are the **lead** and
  never edit code — code is the crewmates' job.
- **`single-pr`** — this session implements **every remaining task in the plan, across all
  phases**, in dependency order, in the **current worktree** on **one branch**, and opens
  **one PR**. It ignores `--phase`. No crew sessions, no stax lanes, no stack. Full flow:
  [references/solo-mode.md](references/solo-mode.md). There you are the implementer.

## Input

`$1` — plan file path, a topic to resolve inside `~/.claude/plans/` (same resolution as
bd-ticket: glob, ask on multiple hits, list 5 most recent if empty), or a raw request with no
plan behind it (see Step 0.1).

| Flag | Effect |
|---|---|
| `--phase N` | (stack) Execute only phase N (number or name). Omitted → every remaining phase, back to back, stopping only at a gate checkpoint (Step 0.5). `single-pr` ignores it |
| `--cap N` | (stack) Max crewmates running at once per wave (default 4) |
| `--step` | (stack) Human-stepped waves: pause after each wave settles and confirm before dispatching the next (recommended for a plan's first crew run) |
| `--yolo` | (stack) Start crewmates with `--dangerously-skip-permissions` instead of the default `--permission-mode auto`. Only when the user explicitly passes it |
| `--continue` | With no structured plan: after bd-plan saves one, carry on executing it in this run instead of stopping (Step 0.1) |
| `--checkpoint` | (stack) Write `CHECKPOINT.md` for the in-flight run and stop. Spawns nothing, changes nothing else — use before clearing context (see [references/checkpoint-resume.md](references/checkpoint-resume.md)) |

**"crew status" (or "status" with no plan named) skips every step below:** run
`~/.claude/skills/bd-execute/scripts/crew-report.sh` and print its output verbatim. Exit 2
means several runs exist — ask which, then pass that run dir. Then handle any 🔁 row per
[references/parallel-mode.md](references/parallel-mode.md) *Retiring a merged lane*.

Unrecognized `--` tokens: note and ignore. `--checkpoint` skips the run entirely: resolve the
run dir, write the checkpoint, report the path.

`stack` keeps execution state in a run dir (`~/.claude/bd-execute/<plan-slug>/`) — its
layout and the `EXECUTION.md` / phase-file formats live in
[references/parallel-mode.md](references/parallel-mode.md). `single-pr` keeps no run-dir state.

**Every PR you mention is a clickable link** — in chat, in tables, in the phase file, in the
plan write-back. Full URL (`https://github.com/<owner>/<repo>/pull/12258`), or the number as
a markdown link (`[#12258](url)`) where a column would blow out. A bare `#12258` is not
clickable in a terminal, so it never appears on its own.

## Step 0: Resolve Plan and Phase

**First, invoke the `bd-decision-log` skill.** Once the plan path is known, open this run
with an `execute:start` row in its log. Every call you make on the operator's behalf from
here on — a derived mode, answers to crewmates, deviation handling — gets a row as it
happens.

1. Resolve and read the whole plan. Required: enumerated tasks with dependencies, `Files:`
   lists, and acceptance criteria. **No plan, or a plan missing that structure → invoke the
   `bd-plan` skill** with the request (or the unstructured plan) as input, whatever its size —
   bd-plan's depth gate keeps small work Lightweight, and its grounding is what the crew
   builds on. bd-plan reviews, autofixes, and saves with no approval prompt. Once it saves to
   `~/.claude/plans/`, **stop**: show the plan path, bd-plan's review summary, and the
   decision log's one-line summary, and tell the operator to re-run `/bd-execute <path>` —
   that re-run is their approval. Edit nothing. **With `--continue`**, the flag is that
   approval: log an `execute:continue` row naming the saved path, show the same summary in
   one block, and carry on at step 2 with the saved plan. Never write the decomposition yourself — no
   invented `Files:` lists, dependencies, or acceptance criteria.
2. **Mode.** Read the plan's `**Execution:**` line and log an `execute:mode` row, `result` =
   `from plan`. No line → apply bd-plan's "Execution mode" rule and log `result` = `derived`.
   A mode asked for at launch ("do it solo") does not override the line: say the plan's line
   wins, and that changing it means editing the plan.
3. Identify phases. A flat (Lightweight) plan is one implicit phase. Skip tasks already
   executed (a `**PR:**`/`**Branch:**` annotation from a previous run, or a settled status
   file in the run dir). `stack` selects the `--phase` tasks, or without `--phase` the first
   phase with unexecuted tasks — later phases follow in the same run (parallel-mode.md
   *Next phase*). `single-pr` selects every unexecuted task in the plan.
4. **Phase discipline (`stack`):** each pass works one phase; tasks outside it do not exist
   for that pass. If a selected task depends on a task in a LATER phase, stop and report the
   plan inconsistency. Under `single-pr`, a task depending on a previous run's still-unmerged
   PR moves the branch base to that PR's branch (solo-mode.md step 1), logged as
   `execute:deviation`.
5. **Checkpoints.** Collect every check a checkpoint lists and log an `execute:checkpoint`
   row for each, `result` = `gate` or `pending`. Two kinds:
   - **Gate** — the check needs the earlier phase merged, applied, or deployed first (a
     migration applied, a deploy, a deployed repro). Under `stack`, the run stops there
     (parallel-mode.md *Next phase*); building on it unverified risks the next phase.
   - **Pending** — anything else (code review, a scenario re-run). The run keeps going: the
     next phase stacks on the unmerged branches, so review still happens bottom-up.
   Run each check once all tasks are done where it can be; report the rest as pending
   (`Pending checks:`), never as `skipped`. `single-pr` has no later phase to protect, so
   both kinds are pending there.
6. **Open Questions, before preflight.** Ask every unresolved Open Question in the plan,
   naming the selected tasks that depend on it, before Step 1 — a failed preflight must not
   hide it. "Defer" is a valid answer and drops those tasks from this run. Never resolve an
   Open Question by running its task.

## Step 1: Preflight

Run and report failures as one batch; each is fatal unless noted. Checks tagged **(crew)**
run only when Execution is `stack`, at Step 3 once its stops are cleared, since they mutate
your session; `single-pr` needs none of them.

0. **Plan mode check, first.** bd-execute is an execution skill: it writes briefs, creates
   worktrees, spawns processes, and pushes (`single-pr` edits code, commits, and pushes here).
   Under plan mode the harness blocks all of that, and a run that discovers this halfway
   through leaves a half-built crew. Note whether plan mode is active — Step 3 then calls
   `ExitPlanMode` once, showing the branch map. **Never call `EnterPlanMode` here**; planning
   belongs to `bd-plan`, and this skill has nothing read-only to offer.
1. `jq` and `gh auth status` (both modes). **(crew)** `stax --version` + `stax doctor` (run
   `stax init` if uninitialized, trunk = the repo default branch) and `claude agents --json`
   (background sessions available) — deferred to Step 3.
2. **(crew) Lead address — deferred to Step 3, run once per run; `single-pr` needs none.**
   Call `ListAgents`; its first line names this session ("This session is <name> [<ref>]").
   That name, with ` [<ref>]` appended when another listed session shares it, is
   `<lead-name>`: the address crewmates `SendMessage`, carried in every brief and in
   `crew.json` `.lead`. Crewmates are named `<run-slug>-task-<id>` (`acme-task-0b`).
   `ListAgents`, `SendMessage` and `claude --bg` work the same from the CLI and the desktop
   app. Background sessions start only in trusted folders; stax lanes are worktrees of the
   repo, so they inherit its trust. A refusal names the folder to trust.
3. `git fetch origin` in the main worktree. Warn (non-fatal) if trunk is behind origin —
   offer `stax sync` but don't run it unasked (it deletes merged branches).
4. **Discover the PR template path** — never assume it. Search the repo's supported
   locations (all case-insensitive):
   ```
   .github/pull_request_template.md | pull_request_template.md | docs/pull_request_template.md
   .github/PULL_REQUEST_TEMPLATE/*.md   (and the same dir under root or docs/)
   ```
   Record the winning path — it goes into every worker brief (`stack`) or the single PR body
   (`single-pr`). Multiple templates in a `PULL_REQUEST_TEMPLATE/` dir → pick the one whose
   name fits the change (a new capability → `feature`, a fix → `bug`/`bugfix`, otherwise
   the closest match) and log an `execute:template` row with the reason. Never ask. None found → note it; free-form Problem / Solution / Testing bodies instead.
5. **(crew)** Previous run detection: if `<run-dir>` has settled status files, this is a
   **resume** — read [references/checkpoint-resume.md](references/checkpoint-resume.md) and
   follow its Resume procedure. (`single-pr` keeps no run-dir state, so it never resumes — a
   re-run just skips tasks the plan already marks executed.)

## Step 2: Branch Map and Waves

For each selected task:

- **Branch name:** `<ticket-key-lowercase>-<short-slug>` when the task carries a
  `**Ticket:**` annotation (bd-ticket ran); else `<plan-slug>-t<N>-<short-slug>`. ≤ 40 chars.
  (`single-pr` collapses the whole plan to one branch — see references/solo-mode.md.)
- **Parent (stack base):** the branch of the task's deepest dependency that has a branch in
  this or a previous run and is not yet merged; otherwise trunk. Dependencies whose PRs
  already merged collapse to trunk.
- **Waves:** topological layers over the selected tasks' dependencies (bd-plan phases are
  usually one wave, but derive anyway — flat plans and intra-phase chains exist). Two tasks
  sharing any path in `Files:` never share a wave; the later task waits, even without a
  declared dependency. Migrations and shared-state tasks stay sequential regardless. `single-pr`
  runs this same topological order sequentially, without the wave grouping.

Sanity: DAG (no cycles); every parent is trunk or a branch created by this plan.

## Step 3: Start

Running bd-execute on a saved plan is the operator's approval: no mode question, no go-ahead
prompt. Open Questions were settled at Step 0.6; only gate checkpoints stop it (Step 0.5).
Stop here only for plan mode (Step 1.0): one `ExitPlanMode` showing the branch map (Step 2)
and the collected checkpoint checks. Never also ask via `AskUserQuestion`.

Then branch on Execution:

- **`single-pr`** → follow [references/solo-mode.md](references/solo-mode.md). No run dir, no
  phase file, no crew preflight.
- **`stack`** → follow [references/parallel-mode.md](references/parallel-mode.md): run the
  deferred **(crew)** preflight (Step 1.1 stax and background sessions, Step 1.2 lead
  address) once for the run, write the phase file, then Steps 4-8.

## Never

Shaping rules (clickable PR links, the PR-body budget, the run-dir layout) live with the
sections that own them — these are the lines you never cross:

- Edit code, resolve conflicts, merge, rebase, or commit on any task branch **under
  `stack`** — that is the crewmates' job. (`single-pr` is the exception: there you are the
  implementer on the one branch, but you still never merge or rebase onto trunk.)
- Send a crewmate message content in a raw `SendMessage` — every steer goes through
  `inbox-send.sh`; the message is only the doorbell.
- Remove a worktree, delete a branch, or stop a crewmate session without the human approving that exact
  task's retirement — merged is a prerequisite, not permission.
- Offer a mode choice, or ask for a go-ahead beyond the stops Steps 0.6 and 3 name.
- Spawn or edit before Step 0.6's questions and Step 3's stops are cleared; spawn a task
  whose dependencies aren't `done`, or two path-overlapping tasks in one wave.
- Re-derive branch names or parents when `phases/phase-<N>.md` exists — the frozen map is the
  only source.
- Keep supervision state only in context — spawn times, decisions, and relayed questions go
  to `crew.json` / `CHECKPOINT.md` as they happen, not at clear-time from memory.
- Run spawn-crewmate.sh calls in parallel.
- Stop a stuck crewmate's session; approve a permission prompt on the human's behalf.
- Execute tasks outside phase N under `--phase N`, or split `single-pr` work across more
  than one branch or PR.
- Re-run Step 1 for a later phase of the same run.
- `stax sync` / `stax sweep` unasked (they delete branches in bulk — retire merged lanes
  one task at a time instead).
- Let a crewmate push or open PRs before the parallel-mode Step 7.4 handoff — after it,
  pushing fixes to its own branch is exactly its job.

## Verification

Before Step 3 hands off:

- [ ] Plan resolved — or, with no structured plan, bd-plan run to a saved plan and the run
      stopped there with its path shown; phase selected; executed tasks skipped
- [ ] `bd-decision-log` loaded; `execute:start` and `execute:mode` (`from plan` | `derived`)
      rows written
- [ ] Unresolved Open Questions asked at Step 0.6, before preflight
- [ ] No mode, template, or go-ahead question asked; checkpoints logged; only gates stop the run. In plan
      mode, one `ExitPlanMode`; `EnterPlanMode` never called
- [ ] Preflight green: gh auth, jq (both modes); PR template discovered. Under `stack`, the
      crew checks — stax doctor, `claude agents --json`, lead address recorded from
      `ListAgents` — run once per run
- [ ] Branch map: every parent is trunk or an in-plan branch; waves are a DAG; no
      path-overlap within a wave

Mode-specific done-checks live in each mode's reference file:
[stack](references/parallel-mode.md) · [single-pr](references/solo-mode.md).
