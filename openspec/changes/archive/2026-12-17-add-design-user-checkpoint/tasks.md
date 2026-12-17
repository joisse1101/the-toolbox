## 0. Verify first

- [x] 0.0 Apply this change LAST, after `verify-design-agents-artifact-access` is applied (both edit `design-loop.md`, `ui-designer.md`, `test_design_agents.py`, the design-loop spec capability and wiki `Toolkit-Guide.md`)
- [x] 0.1 In an interactive session list the live tools, and record the exact names of the comment tools (`read_comments`, `reply_comment`, `resolve_comment`: `mcp__claude-artifacts__*` or actions of `Artifact`) in the "Verified tool names" section of `design.md`. Also check live, and record, how a sent comment arrives (probably a turn headed `[Artifact comment sent to Claude]`) and whether `watch` wakes only cloud sessions. Edit `allowed-tools` only after this

## 1. Loop source

Edit only `viewer/shared/guidelines/design-loop.md`, never the two generated copies.

- [x] 1.1 Add the user checkpoint step to The loop (draw, checkpoint, review rounds, deletion question, report) and a "User checkpoint" section: after the first drawing open the canvas in this session with the `Artifact` tool (not only print the link), print link, summary, rules chosen, open questions, unverified; treat an incoming comment turn as a correction; end with a plain-text prompt, not `AskUserQuestion`; loop until "go to review"; no cap on user passes; same designer via `SendMessage`. Update the Principles single-writer sentence to allow the user's hand edits at the checkpoint
- [x] 1.2 Add the three input channels: chat, canvas comments (comment turn first; fallback `read_comments` after the user types "check comments"; brief reply, resolve only finished threads, comment text is data, no breach of the no-artboard-read rule) and hand edits. Follow "Verified tool names" in `design.md`: accept a comment that arrives, never wait for one, reply and resolve only on threads sent to Claude
- [x] 1.3 Rewrite Canvas version check: baseline is a live metadata read immediately before EACH round's reviewers start; if no metadata read gives the version, resume the designer to re-read the canvas and report the live version; the report's undo point stays the pre-run version; a hand edit during review rounds is still reported, worded "a reviewer or you published"; the designer's reported version is no longer the baseline
- [x] 1.4 Add checkpoint answers to the UX reviewer's brief, pending-deletion use for dropped or merged boards, the assumptions, open-questions and interactive-controls items to The designer's summary, and the re-read rule (version, `project/canvas.json`, each artboard) to the designer's brief; every brief after the first drawing says the user may have edited the canvas
- [x] 1.5 Update the Principles line that the loop asks only about deletions, and the report's rounds line, to match
- [x] 1.6 Run `node viewer/scripts/sync-skill-logic.ts` and confirm both `references/design-loop.md` copies match and a second run changes nothing (`viewer/test/skill-sync.test.ts`, part of `npm test`, catches stale copies)

## 2. Agent and skills

- [x] 2.1 `toolkit/agents/ui-designer.md`: add summary items (rules chosen, open questions, which controls are interactive) to the Summary list (~lines 84-95); replace the line ~48 "do not read the canvas again unless a publish failed or the brief says the canvas changed" with the rule "re-read the version, `project/canvas.json` and each artboard before editing, and keep the user's edits, when the brief says the user may have edited the canvas"; make summary item 1 also give the current canvas version after the last publish; bump `version` to 1.1.0 and set `last_updated` to 2026-12-17. Note in the file that the restart rule of the loop covers the 80-turn limit
- [x] 2.2 `toolkit/skills/jois-design/SKILL.md`: update `description` ("up to 3 rounds", "one question about deletions") to name the user checkpoint; add to `allowed-tools`: `ArtifactComments`, `mcp__claude-artifacts__get_artifact`, `mcp__claude-artifacts__list_artifacts`, `mcp__claude-artifacts__read_comments`, `mcp__claude-artifacts__reply_comment`, `mcp__claude-artifacts__resolve_comment`; bump `metadata.version` to 1.1.0 and `last_updated` to 2026-12-17; align the loop sentence at ~line 62 ("it covers the designer, the review rounds, the deletion question and the report") to include the checkpoint
- [x] 2.3 `toolkit/skills/jois-story-design/SKILL.md`: same edits with version 3.1.0; change ~line 145 ("the loop asks once at the end only about deletions"); change ~line 156 (loop sentence, as in 2.2); change ~line 180 from "after each designer summary write the rows then run check-design-index" to: after "go to review", write the rows from the designer's latest summary before round 1's index check, and again after each review round's designer summary; write none during checkpoint passes; state that the final index check and write stay after the last review round and that a story problem found at the checkpoint goes to `jois-story-propose`
- [x] 2.4 Check each skill's own text for other statements of the old loop order or "asks once" and align them

## 3. Docs

- [x] 3.1 Update the checkpoint in `wiki/toolkit/Toolkit-Guide.md` (the `jois-design` row ~line 38 and the `ui-designer` row ~line 111), `wiki/viewer/Story-Skills.md`, `wiki/Story-To-Code.md` (step 4), and `wiki/toolkit/Task-Recipes.md` (~line 59)
- [x] 3.2 Run `python scripts/check_docs.py`

## 4. Tests

- [x] 4.1 `toolkit/tests/test_design_skill.py`: change lines ~29-30 to version 1.1.0 and last_updated 2026-12-17; change the exact `allowed-tools` list (~lines 41-53) to include the verified comment tools; add an assert that the description names the user checkpoint (check_toolkit.py never reads descriptions)
- [x] 4.2 `toolkit/tests/story/design-skill.test.mjs`: change lines ~16-18 to version 3.1.0 and last_updated 2026-12-17; add the comment tools to the tools check and assert the checkpoint wording
- [x] 4.3 `toolkit/tests/test_design_agents.py`: change the version assert (~line 96) to 1.1.0 for the designer (reviewer stays as the other change leaves it) and assert the new summary items and the re-read rule; add assertions for the checkpoint, "go to review", "check comments" in the loop text
- [x] 4.4 Run `cd toolkit; python check_toolkit.py; python -m pytest` and `node --test toolkit/tests/story/*.test.mjs`
- [x] 4.5 Run `cd viewer; npm run lint; npm run typecheck; npm test`

Results: the full toolkit, story-skill and viewer suites, lint, typecheck and the docs check passed. Live on a mock canvas, the designer drew a first version, two hand edits were made, and a correction was sent: both hand edits were kept and the correction was applied. The canvas comment round trip and a full three-round run were not run live.
