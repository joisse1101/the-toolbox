# Tasks

## 1. Check the download

- [ ] 1.1 Ask the user for a private mock canvas, or for permission to create one. On it, run `mcp__claude-artifacts__list_files`, then `read_file` with `paths` for one board, and `paths` for the design system's `project/components/bundle.css`. Record in `decisions.md` where the files land, how they are named, whether they match the listed sha256, and any refusal. Verify: `decisions.md` holds those four facts, or states that the user declined and the path is untested. If the download does not work at all, stop and revise design.md.

## 2. Plan skill

- [ ] 2.1 In `toolkit/skills/jois-story-plan/SKILL.md`, rewrite "Save the design copies" for both tool sets as design.md says (download, copy to `<stem>.dc.html`, `Write` fallback without the wrapper tag, step 4 the same way, a board that cannot be read), add `mcp__claude-artifacts__list_files`, `Write` and the two `cp` patterns to `allowed-tools`, and set `version` to 1.22.0 with today's `last_updated`. Update the asserts in `toolkit/tests/story/plan-skill.test.mjs` to match. Verify: `node --test toolkit/tests/story/plan-skill.test.mjs` passes, and no sentence in the skill still says a replacement-only session saves no copy.
- [ ] 2.2 In the same skill, have "Check, show, confirm" name the artboards the yes will copy, and have the end of the run list copies saved and artboards with no copy with reasons, both only when there are `Design` lines. Add asserts for both. Verify: `node --test toolkit/tests/story/plan-skill.test.mjs` passes.
- [ ] 2.3 Docs task: modified wiki/user-guide/viewer/Story-Skills.md. Replace the text that says a replacement-only session saves no copy, and add the two places where plan names the copies. Verify: `python scripts/check_docs.py` passes.
- [ ] 2.4 Test live in the mock repo as `CLAUDE.md` says (build the stage before plan, install the skill at project scope, check which copy loads, never write to `~/.claude`): plan a slice with `Design` lines against the mock canvas in a session without the `Artifact` tool. Verify: `designs/` holds one `<stem>.html` per named artboard and `design-system.css`, each opens without the canvas, and the question and report name them. Remove the mock repo afterwards. If no mock canvas is available, say this path is untested.

## 3. Final check

- [ ] 3.1 Run the project's test commands for the whole change and complete any fixes the failures need. Verify: `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test <abs>/toolkit/tests/story/*.test.mjs` and `python scripts/check_docs.py` all exit 0.

## Workflow follow-up

- The user reinstalls `jois-story-plan` globally before the fix reaches other projects.
