# Finish steps

Run these once implementation is past its verification gate. Both modes use them: the crew
brief and solo mode each give the values below. Proof files land in `<proof-dir>`; `gates.sh`
checks them, and in crew mode `write-status.sh done` refuses without them.

| Input | Meaning |
| --- | --- |
| `<base>` | the branch this work stacks on |
| `<proof-dir>` | where the proof files go |
| `<id>` | the task id in proof file names |
| `<pr-template>` | the repo's PR template path, or "none" |
| `<escalate>` | what to do with a decision that isn't yours |

1. Self-review the full diff: `git diff <base>...HEAD` — scope creep, YAGNI, leftover debug.
2. **Code review** — invoke `bd-code-review` on your working tree, before you commit. Fix every
   Critical and Important `auto-fix` finding, then re-run it with `incremental` until the verdict
   is not `request-changes`. A Critical or Important `ask-user` finding is not yours to decide:
   <escalate>. Save the final run's `bd-code-review-verdict` block to
   `<proof-dir>/task-<id>.review.md`, verbatim. Keep the Nitpicks for your report.
3. **Record verification** — review fixes changed the code, so re-run the verification gate
   now (the task's `Verification:` command, the full test suite, lint and typecheck for every
   package you touched — whichever the repo has). Write one line per check to
   `<proof-dir>/task-<id>.verify.md`: `<check>: pass — <command>`, e.g.
   `unit: pass — npm test -w @acme/orders`. A red check is `fail`, then fix and re-run until
   every line is `pass`. Only write a line for a run you saw finish in this session.
4. **Domain testing** — check your session's available agents and skills for any tester
   whose domain matches what you changed. If one matches, dispatch it against your change;
   if it reports failures, fix and re-run. Every plan behaviour scenario whose
   `Demonstrable after` names a task in this change goes into the tester's test description
   verbatim, Given/When/Then intact, followed by every row of the task's Evidence table
   (run, tool, expected); add checks of your own only after those. If no tester matches,
   run the Evidence rows yourself. Save its FULL structured report to
   `<proof-dir>/task-<id>.testing.md` — verbatim, never summarised, so the human can read the
   real thing. If none matches, the file is the line `no matching tester`, followed by the
   result of each Evidence row you ran.
   Never fabricate a report. **The full report does not go in the PR body** (see next step).
5. Write your PR body to `<proof-dir>/task-<id>.pr.md`. This file IS the PR body; nothing
   else fills it.
   - **Invoke the `bd-pr` skill first** and follow its budget. If it isn't available in
     your session, apply this: a PR body is a decision aid, not a work log —
     ~150–300 words for a normal task, and **always shorter than the diff it describes**.
     Count it (`wc -w`) before you finish; don't estimate.
   - Fill the repo's template at `<pr-template>` (if it is "none", write
     Problem / Solution / Acceptance Criteria / Testing). **Copy the template's structure
     faithfully — every heading in its original order, and every HTML comment marker
     verbatim**, including ones that look like empty placeholders: CI can inject content into
     those markers, and dropping them silently breaks it.
   - **Demo/Screenshots section** (whatever heading the template uses): every PR shows
     at least one screenshot or recording **of the running system** here; `gates.sh` fails
     with `pr:no-media` without one. Unit tests, lint, typecheck and their output are never
     evidence, as text, table or recording. A UI change gets browser screenshots or a
     recording (`browser-tester`). A backend or API change gets a recording of real calls
     against the locally running service (`terminal-tester`: GraphQL/HTTP/WebSocket client,
     before on `<base>` and after), or DevTools captures (`bd-devtools-capture`). If the
     running system cannot be reached, stop and <escalate>; never substitute test results.
     Give one item per Evidence row, with the before next to the after where the task has
     a `Before step`. Each item follows `rule-evidence-states-expectation`.
     Reference each file as `![alt](./<name>)`, a bare filename relative to your worktree's
     `.playwright-cli/recordings/` — the lead posts from that folder with `--attach`, and any
     other path ships as a broken image.
   - **Testing section: results, not transcripts.** One line per check — what you ran and
     that it passed. The full tester report lives in `task-<id>.testing.md`; reference
     it, don't paste it.
   - **Never in a PR body:** command output or logs, test-run transcripts, a narration of
     your commits or of what you tried first, restatements of the diff, or the plan task
     pasted back. The reviewer has the diff; they need why it exists and what could go wrong.
   - If `<base>` is not `main`, add the line:
     `Stacked on \`<base>\`; re-target to main once that merges.`

Check the gates. Every field must be `ok` (`testing:skipped` is fine when no tester matched):
`~/.claude/skills/bd-execute/scripts/gates.sh <proof-dir> <id>`

## Post the PR body

Whoever posts runs this — the crew lead per task (parallel-mode Step 7), or you in solo mode.
Inputs: `<pr>` (branch or number, PR already open), `<body>` (the `pr.md` file),
`<recordings>` (the worktree's `.playwright-cli/recordings/`), `<parent>` (the PR's base).

1. **Prepend, never replace.** `pr.md` is a one-shot handoff; once a PR carries its
   description, the PR is the source of truth — a human may have added screenshots or edited
   it since. A fresh PR is rarely empty: bots (CI footers, review summaries, badges) write into
   it within seconds. So check whether the description is already there, not whether the body
   is empty — the count of `pr.md`'s first heading in the live body:
   ```bash
   gh pr view <pr> --json body -q '.body // ""' | grep -cxF "$(grep -m1 '^## ' <body>)"
   ```
   Run it as its own command and read the number before posting — a check chained with the
   post in one command gates nothing.
   - `0` → build the file step 3 posts: `pr.md`, then the live body, so bot blocks survive
     byte-for-byte:
     `{ cat <body>; echo; gh pr view <pr> --json body -q '.body // ""'; } > <body>.post`.
     Post `<body>.post` in step 3.
   - Non-zero → **leave it alone**; re-applying `pr.md` silently destroys a human's edits. If
     it genuinely needs changing, invoke `bd-pr`, which fetches the live body and splices.
2. **Check the body before posting** — you are the last gate:
   ```bash
   awk '/PULUMI_PREVIEW_START/{exit} {print}' <body> | wc -w
   git diff --shortstat <parent>...<pr>
   ```
   Over ~450 words, longer than its own diff, or containing logs / test transcripts / commit
   narration → trim it (invoke `bd-pr`). Keep the template headings and comment markers
   intact, and leave the full tester report in `task-<id>.testing.md`.
3. **Post with attachments.** A bare `--body-file` uploads nothing, so every `](./…)` ref
   (Demo screenshots/recordings) ships broken. From `<recordings>`, attach each ref
   (`grep -o '](\./[^)]*' <body>`); gh rewrites them to CDN URLs in place:
   ```bash
   cd <recordings> && gh pr edit <pr> --body-file <body>.post --attach ./<file> [--attach ./<file>…]
   ```
   Then run `bd-pr`'s post-attach check.
