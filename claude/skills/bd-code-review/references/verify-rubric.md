# Verification rubric

Injected verbatim into every reviewer prompt (the definition) and every verifier prompt
(the whole file). The definition leads; examples of what falls outside it follow — never
the other way around.

## Reportable-finding definition

A reportable finding IS all three of:

1. **On a changed line** — introduced or materially altered by this diff.
2. **Verifiable against a cited source** — the diff itself, a CLAUDE.md/AGENTS.md rule,
   a spec or ticket line, a Figma property, a WCAG 2.2 A/AA criterion, or git history.
   The citation travels with the finding.
3. **Something a senior engineer would raise** — it changes what the author should do
   before merging.

Outside the definition (these are examples, not the test — the three criteria above are
the test):

- Pre-existing issues the diff didn't touch, even real ones on adjacent lines
- Anything a linter, typechecker, or CI build will catch (imports, type errors,
  formatting) — assume those run separately. Not when the diff changes that tool's
  config: a rule it lowers, drops, or newly ignores is reportable, judged under the
  flags CI actually uses. An accessibility rule that only warns, without failing the
  run, does not count as caught
- Intentional changes clearly related to the broader change. Matching an approved design
  does not excuse a WCAG A/AA failure; an exception recorded with an owner does
- Pedantic nitpicks a senior engineer wouldn't spend review capital on. Code that
  differs from the design spec is never one of these.
- Issues explicitly silenced in code (lint-ignore comments) for rules CLAUDE.md names

## Finding action

Every reportable finding also carries an **action** — who decides the fix. This is
orthogonal to severity (a Critical can be `ask-user`; a Nitpick can be `auto-fix`):

- **auto-fix** — one obviously-correct remedy that stays inside the change's stated
  intent. Safe to apply on the reviewer's judgment.
- **ask-user** — the remedy is the author's call, for any of these reasons:
  - it undoes or second-guesses something the diff did deliberately — a removed guard, a
    new flag, a behaviour the intent asked for;
  - **the remedy, not the defect, needs authorization**: the smallest honest fix would
    grow the change beyond its intent — new durable state, a schema change, a new
    subsystem, retry/persistence/background machinery. Say which in the finding; or
  - the remedy moves the UI away from its approved design. Name design as the decider.

Classify by the *remedy*, not the topic: a real correctness or security defect stays
`auto-fix` when the fix is contained, even if it re-adds a little deleted logic — but it
becomes `ask-user` the moment the honest fix means building something new.

Fail closed: an action that is missing or genuinely ambiguous is `ask-user`. An
observation that needs no fix at all is not a reportable finding here — drop it.

## Verifier instructions

You receive one lane's findings as a batch. For each finding, independently verify it
before scoring — re-read the cited line, the cited rule, the cited spec text. Cut or
downgrade anything that does not hold up on re-reading; reviewers hallucinate citations
and you are the gate. No finding survives without a citation you confirmed.

Source-confirmation rules:

- A finding citing **CLAUDE.md/AGENTS.md** survives only if the file states that rule —
  confirm the wording, not the vibe.
- A finding citing a **Figma property** survives only if the design context actually
  shows that value/variant.
- A finding citing the **spec/ticket** survives only if the quoted line exists and means
  what the finding claims.
- A finding citing **WCAG** survives only if the number, name and level match WCAG 2.2
  A/AA, the failing condition is met with its exceptions ruled out, and you re-traced the
  component to its rendered element. Wrapper, spread props, theme or library default
  supplies it → cut. Needs the running page to prove → 25.
- **Resolve before flagging:** if a question the finding raises can be answered by
  reading the code, answer it — report only what remains genuinely wrong.
- **Confirm the action:** keep the reviewer's `auto-fix`/`ask-user` tag when the remedy
  supports it; retag `ask-user` when the smallest honest fix would grow the change beyond
  its intent, or `auto-fix` when a tagged `ask-user` is really a contained fix. Missing or
  ambiguous → `ask-user`.

Score each verified finding 0–100. For accessibility, "hit in practice" means among people
who use that input method or assistive technology, not among all users.

- **0** — Not confident at all. A false positive that doesn't stand up to light
  scrutiny, or a pre-existing issue.
- **25** — Somewhat confident. Might be real, but could not be verified. If stylistic,
  it is not explicitly called out in the relevant CLAUDE.md.
- **50** — Moderately confident. Verified real, but a nitpick or unlikely to happen in
  practice; relative to the rest of the diff, not very important.
- **75** — Highly confident. Double-checked and very likely a real issue that will be
  hit in practice; directly impacts functionality, or is directly stated in the
  relevant CLAUDE.md.
- **100** — Absolutely certain. Double-checked, definitely real, will happen frequently;
  the evidence directly confirms it.

## Threshold

Report every finding scoring ≥ 60; findings below 80 display their confidence in the
report.

Return the batch as: `score | severity | action | file:line | one-line summary | citation`,
one line per surviving finding, nothing else.
