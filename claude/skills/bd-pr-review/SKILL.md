---
name: bd-pr-review
description: >-
  Use ONLY when the user names this skill explicitly, as `/bd-pr-review <PR>` or
  "run bd-pr-review on <PR>". Reviews a teammate's pull request: a plain-words
  orientation, then bd-code-review, then inline comment drafts added to the
  user's pending review after approval. Never trigger on a general request to
  review a PR or code; that is bd-code-review.
argument-hint: "<PR number or URL> [yolo]"
---

# bd-pr-review

Understand a teammate's PR first, then judge it, then comment on it. Orientation
comes before any finding, because a finding on code you haven't oriented in is
hard to weigh. bd-code-review only reads code; this skill owns everything that
touches the PR on GitHub.

```text
resolve PR → orientation → bd-code-review (findings, verdict) → comment drafts → gate → pending review
```

## Step 1: Resolve the PR

Run `gh pr view <pr> --json number,title,body,author,headRefOid,state,isDraft,url`.
Stop with the reason if the PR isn't open or is a draft. Compare the author with
`gh api user -q .login`. If you wrote it, say so, run Step 3 only, and stop:
orientation is for code you didn't write, and commenting on your own PR is noise.

Check out the PR's branch in the review worktree, so local links open files the
PR adds, their line numbers match the comments, and `gh pr view` with no number
finds the PR. Do this only when `git status --porcelain` is empty and the branch
belongs to this review (for example `claude/pr-review-*`):

```bash
gh pr checkout <n>
```

If git refuses because the branch is checked out in another worktree, run
`gh pr checkout <n> -b pr-<n>`. From here on, `headRefOid` is `git rev-parse HEAD`.
The branch tracks the author's branch, so never push from it.

If the worktree is dirty or is the user's own branch, do not check out. Step 4
then shows permalinks only and says why.

## Step 2: Orient

Dispatch one read-only `Explore` agent. Its prompt carries:

- the PR metadata from Step 1 and any ticket or plan linked in the PR body
- the diff command, `gh pr diff <pr>`, not the diff text
- the whole of `references/orientation.md`
- verbatim: "Read only. Do not post, comment, or edit anything. Never fabricate
  a file, line number, or behavior. Do not spawn subagents."

Show what it returns under `## What this PR does`. Fix only names it left
unexplained, following bd-explain.

## Step 3: Review

Invoke bd-code-review with the PR. Show its report below the orientation.

## Proof: every statement, before it is shown

Every statement this skill shows or posts MUST rest on proof that ran in this
session against the PR head. That covers the orientation, the review report,
each draft and the closing note. Proof is a line read at its source, a command's
output, or a build or test run. The author acts on what we post, so an unproven
claim costs them a wrong change. Apply this to bd-code-review's report too,
before you show it.

- **Prove on the real thing.** Run the PR's own build, test or command. A
  stand-in, such as a toy Dockerfile or a minimal repro, is a lead, not proof.
- **Try before you name a blocker.** "Needs registry auth", "too slow" and
  "needs credentials" are guesses until the real run fails. Only a failure you
  saw counts. Quote its error. Only then may a stand-in carry the claim, and the
  draft says it is a stand-in and why.
- **Prove or cut.** "I haven't checked", "not verified", "I recall", "likely"
  and "should" never reach the user or GitHub. Prove the claim, or delete it and
  any finding text that leans on it.
- **Re-prove what you repeat.** A lane's, verifier's or subagent's claim is a
  lead. Before a draft or the report repeats it, check it yourself.
- **History needs a lookup.** "This PR changed X" or "since #N" needs the commit
  or PR you read. Check whether the change is in this PR's diff or only in its
  base.
- **Show run proof.** When the proof is a run, not a read, put it in the draft
  under a Gherkin scenario, following rule-evidence-states-expectation.

| Thought | Reality |
|---|---|
| "The real build needs auth or takes minutes." | Run it. On PR 1764 it built in minutes with the local login. |
| "A toy repro shows the same behavior." | It shows the toy. Run the real target. |
| "I'll mark it not verified and let the user decide." | A caveat is an unproven claim. Prove it or cut it. |
| "The verifier already confirmed it." | The verifier's output is a lead. Re-prove what you repeat. |

## Step 4: Draft comments, then gate

Turn each verified finding into one inline comment, drafted per
`references/comment-style.md` (anatomy and tone rules, then a bd-technical-writing
pass). Give each draft an id `C1..Cn` and show it under this header:

```text
C5 · [add_…/handler.py:312](<repo-relative path>:312) · [permalink](<blob URL at headRefOid>#L<start>-L<end>)
```

The desktop app jumps to a line only when `:line` is inside the link target, so
the line goes in both the text and the target. The permalink uses the full
`headRefOid` and keeps at least one context line each side. Under the draft, add a
`Cited in the body:` line with each file the body cites as a `[file:line](path:line)`
link. Write the header and the cited line as plain markdown lines, never inside a
code fence: a fence shows the links as raw `[text](url)` text. The header and the
cited line are terminal-only. The comment body keeps
plain code spans, because GitHub does not link paths. If Step 1 did not check out
the PR head, drop the local links, show the permalinks only, and say why.

Pass every draft and the closing note through the Proof section, then show
every draft and **stop for explicit approval before any `gh` write**.

At the gate a selection adds only the chosen drafts to the user's PENDING review:
`post all`, `post C1 C3`, `post all except C2`. Declining keeps the review
terminal-only, so the gate is also the opt-out. The `yolo` token is approval for
the whole batch given up front: add every draft at once. Nothing is published, so
the user can check the comments before teammates see them.

Before every post, if Step 1 checked out the PR, get the author's latest commits
with `git pull --ff-only`. If the author force-pushed, the pull fails; run
`gh pr checkout <n> --force`. If HEAD moved, check each selected draft again: its
line still holds the code it quotes and the finding still applies. Then use the
new HEAD as `headRefOid` in the permalinks and the post. Comments already in the
pending review stay on the older commit, and GitHub marks them outdated if their
lines changed.

Then look for the user's pending review, because GitHub allows only one per user
per PR:

```bash
gh api graphql -f query='{repository(owner:"<owner>",name:"<repo>"){pullRequest(number:<n>){id reviews(states:PENDING,first:5){nodes{id author{login}}}}}}'
```

- **No pending review by the user:** create one. Omit `event`, so the review stays
  pending.

  ```bash
  jq -n --arg sha <headRefOid> --arg path <path> --argjson line <line> --arg body "<body>" \
    '{commit_id:$sha, comments:[{path:$path, line:$line, side:"RIGHT", body:$body}]}' \
    | gh api repos/<owner>/<repo>/pulls/<n>/reviews --input -
  ```

  Put every selected draft in the `comments` array. Get the comment URLs with
  `gh api repos/<owner>/<repo>/pulls/<n>/reviews/<id>/comments`.
- **A pending review exists:** add each draft with `addPullRequestReviewThread`.

  ```bash
  gh api graphql -f query='mutation($r:ID!,$p:String!,$l:Int!,$b:String!){addPullRequestReviewThread(input:{pullRequestReviewId:$r,path:$p,line:$l,side:RIGHT,body:$b}){thread{comments(first:1){nodes{url}}}}}' -f r=<review id> -f p=<path> -F l=<line> -f b=<body>
  ```

After each post, show the comment URL and say that it is pending and visible only
to the user. The user submits the review on GitHub.

## Never

- Put a judgment in the orientation. Findings come only from bd-code-review's
  verified lanes.
- Read the full diff into this session. The orientation agent reads it.
- Post a comment before the gate (or its explicit `yolo` bypass), or comment on
  a PR you authored.
- Post outside the user's pending review, or submit that review.
- Push, approve, request changes, merge, or file tickets.
- Guess the author's pronouns. Use their handle, or they/them.
- Show or post a statement without proof that ran in this session, or ship an
  "I haven't checked" caveat in its place.
- Name a blocker you did not hit, or let a stand-in stand for a real run you
  never tried.
