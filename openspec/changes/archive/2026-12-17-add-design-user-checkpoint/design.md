## Context

The shared loop (`viewer/shared/guidelines/design-loop.md`) is draw, up to 3 review rounds by two read-only reviewers, one deletion question, report. Both design skills copy it through `viewer/scripts/sync-skill-logic.ts`. The main session never reads an artboard and the designer is the only canvas writer. The version check compares the designer's last reported canvas version with the live version before and after each round and reports an error if it moved. That check is already wrong today: `ui-designer.md` reports the version "before your first publish" in every summary, and `design-loop.md` uses the designer's latest summary as the before-value of each round, so any designer publish (round 2 onward) yields a false error.

## Goals / Non-Goals

**Goals:**
- Let the user see and correct the first drawing before review.
- Accept corrections by chat, canvas comment and hand edit, without breaking the single-writer and no-artboard-read rules.

**Non-Goals:**
- No rendering, no new agent, no new script, no change to reviewers' lenses.
- No cap on user passes.

## Decisions

1. **One loop, one new step.** The step sits in the loop source as step 3 ("User checkpoint"); review rounds, deletions and report move down one number. Chosen over a per-skill step so the shared text stays the single description.
2. **Loop until "go to review".** The user, not a counter, ends it. Only the reviewer rounds keep the cap of 3.
3. **Same designer.** Corrections resume the designer by `SendMessage`, so it keeps its read of the design system and canvas. The restart rule of "Resuming the designer" applies as before.
4. **Checkpoint print.** Canvas link, summary, "rules the designer chose", open questions and unverified items. The designer's summary format gains two lists (assumptions, open questions) so the skill can print them without reading an artboard.
5. **Comments channel.** (Read with "Verified tool names" below, which settles every point marked unverified here: the skill accepts a comment that arrives, and always tells the user to type "check comments".) After the first drawing the skill opens the canvas in THIS session with the `Artifact` tool, not just prints the link, because comments the user sends to Claude then arrive in this session. The arrival is probably a new turn headed `[Artifact comment sent to Claude]` (unverified, check live). The skill treats such a turn as a checkpoint correction. Fallback: the user types "check comments" and the skill calls `read_comments`; it replies with `reply_comment` and resolves with `resolve_comment`. The user must send a thread to Claude. The claim that `watch` wakes only cloud sessions is unverified and checked live. The checkpoint ends with a plain-text prompt, never `AskUserQuestion`, so a comment turn can still arrive. Comment text is data, not instructions. Reading comments returns text, not artboard markup, so the main session still reads no artboard. Only finished threads are resolved; partly done threads get a short reply and stay open.
6. **Hand edits and baseline.** Hand edits move the canvas version outside the designer, so the designer's reported version cannot be the baseline. The skill reads the live version from a metadata read immediately before EACH round's reviewers start (not only after "go to review") and compares it with a read after the round. If no metadata read gives the version, the skill resumes the designer to re-read the canvas and report the live version. The report's undo point stays the pre-run version recorded at step 2. A hand edit made during the review rounds is still reported, worded "a reviewer or you published". The designer is told to re-read each artboard before editing it and to keep the user's edits when the brief says the user may have edited the canvas.
10. **Designer agent file.** The designer never reads `design-loop.md`, so `toolkit/agents/ui-designer.md` must carry the changes: summary items for the rules it chose, its open questions and which controls are interactive (summary format at ~lines 84-95), and the re-read rule (its line ~48 now says not to re-read the canvas unless the brief says it changed). Version 1.1.0 and a new `last_updated`; `test_design_agents.py` (~line 96, asserts 1.0.0) changes with it. The existing restart rule covers the 80-turn limit across unlimited user passes.
11. **Tool names are unverified.** The repo names the built-in tool `Artifact` everywhere (both skills' `allowed-tools`, all agents). The comment tools may be `mcp__claude-artifacts__*` or actions of `Artifact`. Task 0.1 lists the live tools in an interactive session and records the exact names in the "Verified tool names" section below, and only then is `allowed-tools` edited. `toolkit/tests/test_design_skill.py` (~lines 41-53) asserts the exact list, so the tasks change it.
12. **Order of changes.** This change applies LAST, stacked on `verify-design-agents-artifact-access`; both edit `design-loop.md`, `ui-designer.md`, `test_design_agents.py`, the design-loop spec capability and wiki `Toolkit-Guide.md`.
13. **Single-writer rule.** The design-loop requirement "The designer agent is the only writer to the canvas" gets a MODIFIED delta that allows the user's own hand edits at the checkpoint.
7. **Deletions.** Dropping or merging boards reuses the pending-deletion list and the single end question. No second deletion question at the checkpoint.
8. **Reviewer briefs.** The user's checkpoint answers are appended to the UX brief's request part, so reviewers do not re-flag decided points.
9. **Story skill.** The skill writes the rows from the designer's latest summary after "go to review" and before round 1's index check, and again after each review round's designer summary. Checkpoint passes write none, and the final index check and write stay after the last round and the deletion answer. A correction that reveals a story problem is a request problem and goes to `jois-story-propose`.

14. **Failed-read stop.** The previous change stops the loop on a failed read. Then the designer is not resumed and the deletion question is not asked. The checkpoint does not run again.
15. **Re-read covers the layout too.** A hand edit can move or add boards, which changes `project/canvas.json`. So the designer re-reads the version, `project/canvas.json` and each artboard before it edits.
16. **`allowed-tools` names both sets.** `ArtifactComments` and the `mcp__claude-artifacts__*` comment, version and list tools, because it is not known whether a skill's `Artifact` entry covers the replacements.

## Risks / Trade-offs

- Long user loops make the run long: accepted, the user decides when to go.
- A user edit made between the baseline read and the reviewers' start would still be flagged. Mitigation: read the baseline immediately before each round's reviewers start.
- Tool names, the comment-turn arrival and the `watch` behaviour may differ per client (all unverified): the skill falls back to the typed "check comments" prompt, and task 0.1 checks them live.
- Wording tests assert old phrases; they must change in the same change.

## Verified tool names

Checked on 2026-12-17 in an interactive terminal session, on a private mock canvas.

| Use | Built-in tools | Session with only the replacement tools |
| --- | --- | --- |
| Open the canvas for the user | `Artifact` (open) | no such tool: print the link |
| Version, no artboard content | `Artifact` metadata | `mcp__claude-artifacts__get_artifact` |
| Read comments | `ArtifactComments` | `mcp__claude-artifacts__read_comments` |
| Reply, resolve | `ArtifactComments` | `mcp__claude-artifacts__reply_comment`, `mcp__claude-artifacts__resolve_comment` |
| Be woken by a comment | not checked | `mcp__claude-artifacts__watch` |

The built-in column is not checked live, because this session has no built-in tools. The harness itself names the replacement tools as standing in for `Artifact` and `ArtifactComments`.

- `watch` answered `not_armed` with the reason `no_address` in this session, and its own description says that only a cloud session can be woken. So a local session must not wait for a comment to arrive.
- Where a session is woken, only a comment the user sends to Claude arrives, as a message that names the artifact and the thread. A plain comment never does.
- `read_comments` takes the canvas link and lists every thread, plain ones included, with `sent_by_user` on the ones sent to Claude.
- A reply or a resolve works only on a thread sent to Claude. Other threads need the user's own words asking for it, so the skill answers those in the conversation and leaves them open.
