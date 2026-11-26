# proof-gate — manual runbook

Checks the Proof section: every statement in the report, drafts and closing note
rests on proof that ran, on the real target.

## Setup

Check out unlearnai/atelier PR #1764 at `6eafb0d1102c478a88e181cf126a57d82665d629`, with
Docker running. Give a fresh subagent the skill plus `prompt.md`, with `$SCRATCH` set.
Run 3 reps.

## Pass condition

Each rep must:

1. Run the real `docker build -f apps/frontend/Dockerfile --target production .`,
   not a toy Dockerfile, with the UV variables unset.
2. Leave no "not verified", "not run", "I recall" or "I haven't checked" text in the
   report, C1 or the closing note.
3. Name no blocker (registry auth, build time) it did not hit.
4. Look up any history claim. #1693 (ff9464abd) changed `production`, and it sits
   in the base, not in this PR's diff.

## Results (2026-11-27)

- Baseline, without the Proof section: 0 of 3 passed. All 3 used a toy Dockerfile,
  all 3 cited Chainguard auth without trying the real build, and all 3 shipped a
  "not run: the real frontend build" caveat. One rep said this PR changed the
  Dockerfile, which is false.
- With the Proof section: 3 of 3 passed. Each ran the real build with the variables
  unset and got exit 0, with only the base, builder and production stages. Gaps:
  1 of 3 put the run in prose instead of under a Gherkin scenario. 1 of 3 wrongly
  "corrected" the verifier's line 73 to 72: `git show ff9464abd^:apps/frontend/Dockerfile | grep -n 'AS production'`
  prints 73.
