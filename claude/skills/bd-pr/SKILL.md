---
name: bd-pr
description: Writes and trims pull request descriptions against a word budget so the body stays a decision aid rather than a work log. Use whenever a PR description is being composed, updated, or trimmed — including from inside /pr, /babysit-pr, `gh pr create` and `gh pr edit` — and when the user says a PR is too long, verbose, bloated, or hard to read, asks to shorten a PR description, or runs /bd-pr. Invoke BEFORE writing any PR body text, not after.
---

# bd-pr

A PR description is a decision aid, not a work log. Its only job is to help a reviewer decide, quickly and correctly, whether this should merge. Every sentence that doesn't move that decision is a tax on it.

Reviewers get through at most 20-28% of a page and 79% scan rather than read, so writing 4x as much doesn't transfer 4x as much. It transfers less reliably, because the paragraph that matters is now competing with forty that don't. Length also reads as doubt: 5,000 words on one SQL view tells a reviewer the author isn't sure it's right.

## Plain language comes first

The goal is that the reviewer understands the change. The budget below is a means to that, not the point. A short description packed with jargon fails just as hard as a long one, and cutting words without making the meaning clearer is wasted effort.

This applies to **Problem, Solution, Acceptance Criteria and Testing**. Demo and Resources are images and links, so they're exempt.

Write those sections for a competent engineer who has none of your context: they weren't in the ticket, haven't read the design doc, and don't know what you tried first.

Write Problem and Solution the way `bd-explain` explains: gloss every term, show how it works today with a sketch, and finish with a case table that includes one case that stays the same. Make the sketch a real sample from the running system when the change acts on data.

**Invoke the `bd-technical-writing` skill on those sections before you count the budget.** It owns sentence-level clarity, staying true to the facts, and the AI-tell pass. The rules below are the ones specific to PRs.

- **Concrete over abstract.** "The view returns every customer's rows" beats "tenant scoping is delegated to the repository layer." Say the thing that happens, not the architectural category it belongs to.
- **Expand or link the first use** of any acronym, internal term, role name or table name a reviewer outside your squad wouldn't know.
- **Say what breaks if this is wrong**, in terms of what a person would see, not what a system would do. "A customer sees an order that was deleted" beats "a missed predicate degrades data integrity."
- **Prefer a table, list or code block over a paragraph** when it scans faster. Words in a table are cheap to scan; the same words in prose are not.
- **Keep it factual.** Don't repeat in prose what the Requirements or Testing checkboxes already say.

Test it like this: could a reviewer from another squad read Problem and Solution once, at speed, and correctly say what changed and what could go wrong? If not, simplify the words before you cut them.

## The budget (check this, don't estimate it)

Count before `gh pr create` or `gh pr edit`:

1. Write the body to a file.
2. Invoke the `bd-technical-writing` skill on Problem, Solution, Acceptance Criteria and Testing, and apply its edits. A passing word count does not replace this step.
3. Count:

```bash
# words in the body you are about to post (strip any bot-managed marker blocks first)
sed '/^```gherkin/,/^```$/d' body.md | wc -w
# lines of code the PR actually changes
git diff --shortstat "$(gh pr view --json baseRefName -q .baseRefName)"...HEAD
```

| Change | Budget |
| --- | --- |
| Trivial: config, copy, a version bump, a constant | under 40 words |
| Normal: one self-contained change | 150-300 words |
| Risky: auth, migrations, grants, money, deletion, RLS | up to 450; name the risk and blast radius in Solution |
| Bigger than that | Cut it, or split the PR |

Two hard rules:

1. The body must be shorter than the diff. Always. If the prose outruns the code, the reviewer either skips the prose (wasting all of it) or reads it instead of the code (worse).
2. Past 450 words you are writing a log, not a description. Aim for about 300 words on a normal change; that is the target, not the floor.

This is a **word** budget, not a byte budget. Screenshots, recordings, diagrams and Gherkin scenario blocks don't count against it: the first three don't consume reading attention the way prose does, and scenarios are the test contract reviewers and e2e runners check the change against. Keep scenarios in the Demo/evidence section of the body, never in a comment. Prose is what gets cut.

## Start from the repo's template

Read the template fresh before writing — don't rely on a remembered version, it may have changed:

```bash
cat .github/pull_request_template.md
```

(If that path is missing, check `docs/pull_request_template.md`, the repo root, and `.github/PULL_REQUEST_TEMPLATE/`.)

Use it as the exact base for the body: keep its headings and their order, and map the shape below onto its sections. If the repo has no template, use the shape below as the structure.

## Shape

1. **Problem**, two sentences. Why this change exists.
2. **Solution**, three to five sentences. What changed and why, not how. The reviewer can read how. No paragraph runs past three sentences: when Solution needs more, write a one-sentence lead, then one bullet per distinct fact (query, auth, UI, what's deliberately not done).
3. **Acceptance Criteria** and **Testing**, one line per checkbox. Never a paragraph inside a checkbox.
4. **Resources**: ticket, design doc, dependent PRs. Link the published design doc, not a local `*.md` path.
5. **Demo/Screenshots** (use whatever heading the repo's template uses), in the body, not a comment. See below. Every PR shows evidence there, including non-UI changes.

Reuse the commit message. A well-written commit already leads with the decision and explains the why, so the Problem and Solution sections are usually that message lightly edited.

## Examples by size

Scale the prose to the change. These are complete Problem + Solution sections, not excerpts.

Trivial:

> **Problem:** The Datadog RUM sample rate is 100% in prod, which burns quota on sessions nobody looks at.
>
> **Solution:** Drops it to 20%.

Normal:

> **Problem:** The sales report groups by `order.created_by`, which is the staff member, so team totals double-count orders that were reassigned.
>
> **Solution:** Groups by `order.owner_id` instead and extends the composite index to cover it. No API change; the endpoint already returns the owner.

Risky, spans several layers (query to UI): lead sentence, then bullets, risk first. The same content as one paragraph is a wall a reviewer skims past, and the risk gets lost in the middle.

> **Problem:** The store dashboard has no metric cards yet. This is the first single-value card, and the others will copy its pattern.
>
> **Solution:** Adds a refund count for the last 30 days, from repository query to a card on the dashboard's Orders panel.
>
> - The `order_stats` view bypasses row-level security, so tenant isolation depends on the query adding a `tenant_id` filter. Get it wrong and one store sees another store's refunds. A test on the rendered SQL covers single-tenant and admin callers.
> - Counts orders with status REFUNDED and `updated_at` inside the caller's window.
> - Goes through the existing permission check and returns a plain integer, with no currency.
> - Doesn't re-filter soft-deleted rows. The view already does.

Restructure (many files moved): keep the prose to why, and put the moves in a table.

> **Problem:** GraphQL resolver files sit in three folders, so every new resolver touches all three.
>
> **Solution:** Consolidates them under `src/graphql/`. Imports updated, no logic changes.
>
> | Before | After |
> | --- | --- |
> | `src/api/resolvers/` | `src/graphql/resolvers/` |
> | `src/api/schema/` | `src/graphql/schema/` |

## Where everything else goes

| Content | Goes to | Not the body because |
| --- | --- | --- |
| Why the code is shaped this way | a code comment | the next reader is in the file |
| Alternatives considered, rejected designs | the design doc | already written and linked |
| Testing evidence: tester/agent reports, test output, EXPLAIN plans, migration logs | the demo/screenshots section | evidence belongs with the demo, where reviewers look first |
| How you handled review feedback | a reply on the thread | pre-empts the reviewer and duplicates the thread |
| An unrelated CI failure | its own ticket, one link | not this PR's argument to make |
| Debugging path, dead ends, what you tried first | nowhere | doesn't change the merge decision |
| Demo screenshots and recordings | **the body**, in the demo/screenshots section | images cost no reading budget, and it's the first thing a reviewer opens |

Never paste raw command output or long reports inline as prose. If text evidence matters, summarize it visibly in the demo/screenshots section as a short table or a few bullets, and count those words against the budget. Never hide evidence in a collapsed `<details>` block: reviewers skim past the toggle and never open it. Raw output too long to summarize goes in a PR comment, with one line in the section pointing at it. Keep the Testing checkboxes to one line each.

## Demo/Screenshots

Repos name this section differently: `## Demo`, `## Screenshots`, `## Evidence`. Use the heading the repo's template uses; the rules below are the same regardless of the name.

It goes in the body, not a comment, because the budget caps words and a screenshot isn't words. It's also the first thing a reviewer opens on a UI change, and a comment is easy to miss. Testing evidence lands here too (see the table above).

The cap is on volume, not placement:

- **In the body:** up to about three images, or one short recording, showing the change itself. Before/after pairs count as one. Text evidence is a visible summary (table or bullets), never a collapsed `<details>` block.
- **In a comment:** full walkthroughs, per-state galleries, multi-viewport sets, raw automated browser-test runs. Leave one line in the section pointing at the comment.
- **No user-visible change:** still show a screenshot or recording of the running system, such as a terminal recording of real API calls before and after, or the source system next to the resulting record. Unit tests, lint and typecheck output are never evidence, in any form. A line saying "no user-visible change" alone is never enough.

Never move a demo/screenshot section the user added by hand out of the body, and never replace their screenshots with your own description of them.

### Attaching via gh CLI

`gh pr create` and `gh pr edit` upload images and videos with `--attach` and place them in the body. Never post an artifact as a standalone `gh pr comment` — that's the default failure mode, and it strands the evidence where a reviewer misses it. (A comment is only for the overflow cases above: full galleries, per-state sets, raw browser-test runs.)

To land an artifact in the right section rather than appended at the end, reference it there first, then attach it. gh rewrites a body reference that matches an attached path — `![alt](./local.png)` becomes the uploaded CDN URL, in place. An attached file the body doesn't reference gets appended to the end instead, which is what puts artifacts in the wrong place.

1. Write the reference into the matching heading in your body file:

   ```markdown
   ## Screenshots
   ![Order list filtered by owner](./recordings/order-list.png)
   ```

2. Attach the same local path when you post the body:

   ```bash
   gh pr edit --body-file body.md --attach './recordings/order-list.png#Order list filtered by owner'
   ```

Alt text follows the path after `#`, for images only. Video has no alt text, and gh refuses the command (`cannot set alt text on video`) if you give one, so attach a video by its plain path. Up to 50 files per command.

Video (`.webm`, `.mp4`, `.mov`) renders as a player only as a bare `user-attachments` URL alone on its own line, with a blank line before and after. gh rewrites `![demo](./recordings/demo.webm)` to a plain `[demo](URL)` link, which shows as a dead link. Reference the video as `[demo](./recordings/demo.webm)` and attach it, then replace that link with the bare URL on its own line and post the body again with `gh pr edit --body-file`.

Run the command from the directory the `./` paths resolve against. Outside a git checkout, pass the repo inline as `-R owner/repo`; zsh passes a flag held in a variable (`gh $R`) as one argument, so gh can't resolve the repo.

When the PR is already open, follow **Updating an existing body**: fetch the live body, splice the `![]()` reference under the existing heading, then `gh pr edit` with `--body-file` and `--attach`. Don't re-attach an artifact the body already shows.

After posting, check the live body before reporting done. On a private repo a plain `curl` of a `user-attachments` URL returns 404 even when the upload worked, so send the token:

```bash
gh pr view <n> --json body -q .body | grep -c '](\./'   # must be 0: a leftover local ref is a broken image
gh pr view <n> --json body -q .body | grep -o 'https://github.com/user-attachments/assets/[^)]*' |
  while read u; do curl -sL -o /dev/null -w '%{http_code} %{content_type}\n' -H "Authorization: token $(gh auth token)" "$u"; done
```

Every asset must return `200` with an `image/*` or `video/*` type.

## Updating an existing body

If the PR is already open, never blindly overwrite its body — the human may have edited it by hand since you last saw it. Always fetch the live body from the remote first, compare it against what you have, and splice your edit into the fetched version:

```bash
gh pr view --json title,body
```

Never regenerate from scratch, and never edit from a locally cached copy. Preserve:

- any bot-managed block delimited by HTML comment markers (badge headers, CI or infra preview blocks) — keep them byte-for-byte
- any demo/screenshot images, recordings or prose the user added by hand
- the author's own structure and wording — if the fetched body differs from what you last wrote, the human edited it; keep their version and make the minimum edit needed

If a section has grown past its budget since the last edit, trim it in the same pass.

## What not to do

These patterns force the reviewer to reverse-engineer the PR, and each is a reason to send it back:

- **Diff narration.** Listing what changed file by file ("renamed X to Y", "moved the hook", "updated imports") restates the diff in worse detail. Say why the change was made; the reviewer can read what it did.
- **Context-free rewrites.** A restructure or rewrite whose Problem section doesn't say what prompted it forces the reviewer to reverse-engineer intent from the diff.
- **Cross-package changes without explanation.** If the PR touches more than one app, package or domain, spend one sentence on why they move together. Unrelated-looking changes with no stated connection are a red flag.
- **Template placeholders left in.** Never post placeholder items like `Requirement A`, unfilled link stubs, or the template's own instruction text. Fill each section or replace it with one line saying it doesn't apply.
- **Unchecked noise in the checklists.** Delete Requirements and Testing items that don't apply instead of leaving them unchecked; the reviewer uses what remains to verify coverage.

## Before posting

- Did `bd-technical-writing` run on Problem, Solution, Acceptance Criteria and Testing?
- Could a reviewer from another squad read Problem and Solution once and say what changed and what could go wrong?
- Is every acronym, role name and table name expanded or linked on first use?
- Is the body shorter than the diff?
- Can a reviewer find the one risky thing in five seconds without scrolling?
- Does any paragraph run past three sentences? Break it into a lead plus bullets.
- Is anything here a record of what I did rather than what a reviewer needs?
- Does any fact appear twice? Keep the copy closest to the code.

## Grounding

- [Writing good CL descriptions](https://google.github.io/eng-practices/review/developer/cl-descriptions.html) and [Small CLs](https://google.github.io/eng-practices/review/developer/small-cls.html), Google Engineering Practices
- [Code Review at Cisco Systems](https://static0.smartbear.co/support/media/resources/cc/book/code-review-cisco-case-study.pdf), SmartBear: detection falls off past 400 lines under review
- [Expectations, Outcomes, and Challenges of Modern Code Review](https://sback.it/publications/icse2013.pdf), Bacchelli & Bird ICSE 2013: understanding the change is the reviewer's hardest problem
- [How Little Do Users Read?](https://www.nngroup.com/articles/how-little-do-users-read/), Nielsen Norman Group
