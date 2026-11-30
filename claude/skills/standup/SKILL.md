---
name: standup
description: Draft the user's daily stand-up from everything their Jira tickets and PRs did since their previous stand-up, show it for review, then post it to a Slack channel given as the argument. Use when the user runs /standup <channel>, or says "post my stand-up", "write my standup", "standup update to #channel", or "daily update to Slack".
argument-hint: "<#channel> [extra notes]"
---

# Stand-up

Turn what the user's tickets and PRs did since their last stand-up into a short report of one sentence per piece of work, let them edit it, then post it to the Slack channel named in the argument.

## Arguments

- First argument: the Slack channel (`#team-standup`, `team-standup`, or a channel ID like `C0123ABC`). Required. If missing, ask for it before doing anything else.
- Anything after the channel is free-text notes from the user (e.g. `blocked on QA env`). Put it in the section it belongs to, in the user's words.

## Step 1: Find the previous stand-up

1. Resolve the channel: strip `#`, then `slack_search_channels` with the name as `keywords` (include `private_channel`). Pick the exact name match; if none or several, ask.
2. Find the user's last message there: `slack_search_public_and_private` with query `from:<@USER_ID> in:<#CHANNEL_ID>`, sorted by `timestamp` desc, limit 1. The user's own ID is stated in the Slack tool descriptions.
3. `<since>` is that message's time. If there is none, use the previous workday 00:00 (last Friday on a Monday).
4. Read the items the previous stand-up planned (its 🎯 Today lines, or whatever list it used). Each must show up again in this report, as done or still in progress. If one has no ticket or PR activity, ask the user for a line rather than dropping it.

## Step 2: Gather in parallel

Prefix each `gh` call with `timeout 20`. A source that fails or is not connected is skipped and named in the preview as `⚠️ Couldn't read <source>`; never fail the whole stand-up.

- **Tickets touched:** JQL `assignee = currentUser() AND updated >= "<since>"`, plus `assignee = currentUser() AND statusCategory = "In Progress"` for tickets with no update. Fields: `summary`, `status`, `priority`. For each ticket in the first query, read its changelog to see whether the status changed since `<since>` and to what.
- **PRs authored:** `gh search prs --author=@me --updated=">=<since>" --json number,title,url,repository,state,isDraft --limit 50`. Merged ones show `state: merged`.
- **PRs reviewed:** `gh search prs --reviewed-by=@me --updated=">=<since>" --json number,title,url,repository,author --limit 30`; drop PRs the user authored.

Get `cloudId` and the site base URL from `getAccessibleAtlassianResources`; build ticket links as `<site-url>/browse/<KEY>`.

## Step 3: Combine

Group everything by ticket. Match a PR to a ticket by the ticket key in its title or branch (`[ABC-123]`, `abc-123-…`). One ticket = one line, however many PRs it has. PRs with no ticket get their own line.

Put each ticket in a section by where it stands now:

- **✅ Done**: the ticket moved to Done, or its PR was merged since `<since>`.
- **🎯 Today**: the ticket is still in progress, in review, or was planned in the previous stand-up and is not done.

Write each line as one short sentence: what happened or what is next, then the ticket link. Say the state in plain words ("merged", "in review", "waiting on QA"), never the raw Jira status.

## Step 4: Draft in this format

Keep the whole post under about 10 lines. Shown in Slack mrkdwn below; when sending with `slack_send_message`, which takes standard markdown, write bold as `**text**` (a single `*` renders italic).

```text
*Stand-up*

✅ *Done*
• Shipped the settings page redesign, [ABC-12](url)
• Reviewed 3 PRs ([#456](url), [#457](url), [#460](url))

🎯 *Today*
• Finishing API pagination, in review, [ABC-15](url)
• Testing CSV export fix on QA, [ABC-18](url)

🚧 *Blockers*
• None
```

Rules:

- One link per item, matched to what the line talks about. A line about work links the ticket to Jira: `[ABC-12](<site-url>/browse/ABC-12)`; don't add its PRs. A line about PRs (reviews, or a PR with no ticket) links each PR to GitHub by number alone, no repo name: `[#123](<PR url from gh>)`. Before showing the draft, check that every ticket key and PR number is linked, including in the user's notes and the blockers.
- Emoji only on the three section headers; none in the title or bullets.
- All reviews collapse into one line.
- Drop tickets that changed only cosmetically (labels, sprint, assignee) with no status move or PR activity.
- 🚧 Blockers: the user fills this in. Use their notes if given, otherwise `None`. Never guess blockers from the data.

## Step 5: Review, then post

1. Show the draft in chat with the channel name and the `<since>` time it covers, and ask: post, edit, or cancel. **Never post without an explicit yes in this turn.**
2. On edits (blockers included), revise and show again.
3. On yes, send with `slack_send_message` (`channel_id`, `message`, `unfurl_app_links: false`). Return the message permalink.

If Slack is not connected, print the final draft so the user can paste it.
