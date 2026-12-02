---
name: bd-blast-radius
description: "Find who notices a code change outside its diff — every consumer of what it touches, what each one depends on, and the reason the change is safe, proven by running real code. Use for 'blast radius of X', 'what could this break', 'what else does this touch', 'who depends on this and would it break them', or a plan or ticket that rests on a claim about current code ('X is internal-only', 'Y already validates this') that should be tested before design starts. Not for reviewing the diff's own lines (bd-code-review) or listing references with no change in mind."
---

# bd-blast-radius

The diff shows what changed. This skill finds who notices: the consumers grep misses, the reason the change is safe, and what the search could not reach.

At design time, treat any claim about current code as untested until the consumers confirm it.

## 1. Pin down the change

Read the diff and state the new behavior, implicit effects included. With no diff yet, state the proposed change and the claim under test. For intent, read the PR if there is one (`gh pr view`) and the history of the touched lines (`git log -L`).

List the surface it touches: exports, endpoints, schema types, DB columns, events, config keys, feature flags, file formats, error messages.

Where the surface is a public contract, diff it mechanically. If the repo has a schema or API diff tool, run it base against head and keep the output. Otherwise generate the exported types or schema at both commits and diff them. A dirty diff is your census list. A clean one clears type and schema bindings only; still census behavior.

## 2. Census the consumers

For each surface item, find its consumers and name what each one binds to:

- a type or import
- generated code (clients, ORM models, protobuf stubs)
- wire bytes or JSON field names
- a DB column or stored format
- observable behavior: error text, ordering, timing, defaults

The binding decides what breaks. A field rename can be harmless on the wire and fatal to generated code and JSON readers.

Symbol search misses whole classes of consumer, so check them directly:

- dependencies: open the vendored or installed source at the exact version in the lockfile, plus any patch the repo applies
- timing: teardown, retries, transactions, async callbacks
- indirection: string-built keys, reflection, dynamic dispatch
- other readers of the same bytes: another service, another language
- config and feature flags

Two cases look safe and often aren't:

- **Adding is not automatically safe.** A new enum value, union member, status, or wider accepted input breaks every consumer that treats the set as closed. Read each `switch`, exhaustive match, validator and display map, not just the line grep found.
- **Old and new code run side by side.** During a deploy both versions share the same DB, queue, cache and API. Check that the old reader handles what the new writer writes, and the reverse. A removed or renamed column, field or event is still read by the version that hasn't rolled out yet.

## 3. Find and prove why it's safe

A change that looks risky usually rests on a single safety reason, such as "only the web app calls this endpoint, and it ships in the same deploy". Hunt for that reason first; prove it and most of the risks fall with it.

A claim is only as strong as the check that could have disproved it. Tag every claim with how you know it:

- **Ran:** you executed the code at issue (a script or test) or queried logs, metrics, traffic or data, and the result would have differed if the claim were wrong. Paste the command and its output. Show the check fail once against the broken case, or say you couldn't.
- **Read:** cited code: a `file:line`, dependency source at the shipped version, or a search with its query and scope. A failure path traced step by step is **Read** when every step is cited.
- **Assumed:** neither. Subagent claims stay **Assumed** until you re-run or re-read them.

A reason with several parts takes its weakest tag.

The safety reason needs **Ran**. Pick the check that could disprove it: a script for dependency behavior, a log or traffic query for "nobody else calls this", a test with old and new code against the same data for deploy order. If only **Read** is possible, as with many race conditions, say why and leave it unproven; don't manufacture a run.

## 4. Rate each risk

Estimate how likely each risk is and what it costs if it lands. Cost includes how hard the change is to undo: destructive data changes, persisted formats and published contracts are one-way doors, so rate them higher than code you can redeploy.

Every risk names a consumer. A consumer outside the repo cites the log or traffic query; if you have none, list it under Couldn't see.

When the surface has consumers across several services or packages, send the same question to a subagent on a different model (`Agent` with `model`) and merge the answers.

## Report

- **Change:** the new behavior, implicit effects included.
- **Safe because:** the reason, its tag, and the pasted proof. Anything short of **Ran** is **unproven**; say which tag it reached and why.
- **Risks:** for each, the consumer, its binding, its tag and evidence (`file:line` or query), how it breaks, likelihood, cost and whether it can be undone, and how to check.
- **Cleared:** each item ruled out, with **Ran** or **Read** and the evidence.
- **Couldn't see:** the universe you searched (this repo, these packages), what that search can't reach (dynamic dispatch, string-built keys, other repos, other languages, runtime config), and every **Assumed** claim. These are not cleared.
- **Before you merge** (or **Before you build** at design time): the smallest check that would catch the real breakage, and the existing tests that already cover each risky consumer, or "none".

Run the report through the `plain-english` skill. Remove private details before posting it anywhere public.
