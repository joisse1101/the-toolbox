# Tasks

## 1. Prove the calls the agents need

- [x] 1.1 Check live, with a made-up file under `.scratch/`, that a subagent whose file lists `mcp__figcraft__*` tools can open the file, read one frame, render it, change it and save. Verify: `.scratch/agents/` holds the record with the working calls; when a subagent does not get the tools, stop as blocked.
- [x] 1.2 Check that a save is refused after another process changed the file, and that comments can be read, answered and resolved without a window. Verify: a new test in `toolkit/tests/story/` shows each against the installed FigCraft and skips with a message without it.

## 2. Record a FigCraft file in designs.json

- [x] 2.1 Change `viewer/shared/skill-support/design-pointer.ts` and `design-index.ts` as design D2 says. Verify: `viewer/test/shared/design-pointer.test.ts` and `design-index.test.ts` cover a path in the project, a full path outside it, a path that does not end in `.figcraft`, an old link, and a name going from a link to a file.
- [x] 2.2 Add `--where` to `toolkit/skills/jois-figcraft-convert/connect.mjs` as design D3 says. Verify: tests with a stand-in `claude` cover a project beside the designs folder, a worktree of it, a project elsewhere and no FigCraft entry.
- [x] 2.3 Update both `write-design-pointer.mjs` scripts and `check-design-index.mjs`, and run `viewer/scripts/sync-skill-logic.ts`. Verify: the script tests in `toolkit/tests/story/` cover a missing file and an old canvas, and a second sync changes nothing.

## 3. The loop and the conventions

- [x] 3.1 Rewrite `viewer/shared/guidelines/design-loop.md`: what a canvas is, the copy to go back to, fingerprints, comments, the checkpoint and rendered pictures. Verify: every requirement of the `design-loop` delta has its sentence, and the synced copies match.
- [x] 3.2 Rewrite sections 2 and 3 of `viewer/shared/guidelines/design-conventions.md` for pages, frames, links between frames and the new `designs.json`. Verify: the synced copies match and no part tells design to draw on claude.ai.
- [x] 3.3 Docs task: modified wiki/contributing/toolkit/Command-Details.md and modified wiki/contributing/viewer/architecture/Story-Skills-Internals.md. Verify: `python scripts/check_docs.py` passes.

## 4. The two agents

- [x] 4.1 Rewrite `toolkit/agents/ui-designer.md` with the calls proven in group 1, instances and variables, saving after each screen, and the summary. Verify: `toolkit/tests/test_design_agents.py` covers the tools, the calls and the guard hook.
- [x] 4.2 Rewrite `toolkit/agents/artboard-reviewer.md` with only reading and rendering tools. Verify: `test_design_agents.py` fails when a writing tool is listed.

## 5. The two skills

- [x] 5.1 Update `toolkit/skills/jois-design/SKILL.md`: the connection check, the one question, the old-canvas path, the brief, the report and `allowed-tools`. Verify: `toolkit/tests/test_design_skill.py` and `design-skill.test.mjs` cover them.
- [x] 5.2 Update `toolkit/skills/jois-story-design/SKILL.md` the same way, with the story index kept as it is. Verify: the story design tests cover the old-canvas path and an unchanged index after a conversion.
- [x] 5.3 Docs task: modified wiki/user-guide/Story-To-Code.md, modified wiki/user-guide/toolkit/FigCraft.md, modified wiki/user-guide/toolkit/Task-Recipes.md, modified wiki/user-guide/toolkit/Toolkit-Guide.md, modified wiki/user-guide/viewer/Story-Skills.md. Verify: `python scripts/check_docs.py` passes.

## 6. Check the whole loop

- [x] 6.1 Run the loop live once on a made-up request in a throwaway project under `.scratch/`, with a FigCraft entry of that session's own that is limited to that project, by telling a session to follow the edited skill files by path, so that no installed copy is used or changed. Verify: the file holds the screens, both reviewers read every one, and the record names the turns used.
- [x] 6.2 Run the project's tests and fix what fails. Verify: `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test` over `toolkit/tests/story/*.test.mjs`, and in `viewer/` `npm test`, `npm run lint` and `npm run typecheck` pass.

## 7. Fix round 1 (from opsx:verify)

- [x] 7.1 Fix: requirement "Design agents can be checked for artifact access" has no repeatable check, in toolkit/tests/live/check-design-agents.mjs
- [x] 7.2 Run the project's test commands and fix any failure
