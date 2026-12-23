# Tasks

## 1. Slice scripts work from a draft folder

- [ ] 1.1 Add `--draft <folder>` to `toolkit/skills/jois-story-plan/write-diagram.mjs`: build the input from `slice.json`, `UC-<slice>.md` and `tasks.md`, refuse a folder outside the current folder, and keep standard input working. Verify: new tests in `toolkit/tests/story/` write the same files from a folder and from standard input, and cover a missing file, a bad `slice.json`, an outside folder and `--check`.
- [ ] 1.2 Add `--compare <folder>` to `read-diagrams.mjs`: print match or the file and section that differ, then the `canvases:`, `copies:` and `tasks:` parts, and never the text. Ignore the generated story list and carried ticks. Verify: new tests cover a match, a changed section, a changed task, a carried tick and an outside folder, and assert that no document text is printed.

## 2. The three plan agents

- [ ] 2.1 Find out which artifact read tools reach an agent: in a session with only the `mcp__claude-artifacts__*` tools, dispatch an agent whose tool list names them and read one mock artboard. Verify: the result is written in `design.md` under "Artboards", and the reader's tool list follows it.
- [ ] 2.2 Move the reading rules of `jois-story-plan/SKILL.md` to `references/reading-sources.md` and the drafting rules to `references/drafting.md`, keeping their wording. Verify: `plan-skill.test.mjs` finds each moved rule in its new file and not in `SKILL.md`.
- [ ] 2.3 Write `toolkit/agents/slice-reader.md`: brief contents with sources, story hashes and commit, artboards kept in `.scratch/artifacts/`, the report format and the 800-word limit. Verify: a new `toolkit/tests/test_plan_agents.py` checks its tools, preloaded data-model skill, limits and report parts.
- [ ] 2.4 Write `toolkit/agents/slice-drafter.md`: draft files, `--check --draft` until it passes, no filled decision, every note accounted for. Verify: the same test file checks these rules.
- [ ] 2.5 Write `toolkit/agents/slice-verifier.md`: every check of `jois-story-verify`, the comparison with the notes, findings only. Verify: the same test file checks these rules and that the agent has no edit tool.
- [ ] 2.6 Add the guard hook to each agent that has a shell: refuse a slice write without `--check`, `write-freeze.mjs`, `git commit`, `git push` and `gh`. Verify: tests run the hook with an allowed and a refused example of each command.
- [ ] 2.7 Add the three rows to `toolkit/benchmark/model-choices.md` as sonnet, "baseline, not yet measured". Verify: `python check_toolkit.py` in `toolkit/` reports no problem.
- [ ] 2.8 Docs task: modified `wiki/user-guide/toolkit/Toolkit-Guide.md` with the three agents, the new agent count, their guard and the command that installs them. Verify: `python scripts/check_docs.py` passes.

## 3. Plan runs through the agents

- [ ] 3.1 Rewrite the start of `jois-story-plan/SKILL.md`: the agent check, scope and mode, the working folder with its ignore check, the notes format, saving each answer in the same turn, and resuming from notes, brief or draft. Verify: `plan-skill.test.mjs` checks each rule and their order.
- [ ] 3.2 Rewrite the checkpoint and draft steps to dispatch the reader and the drafter, name what each brief holds, ask returned questions, and list the files the main session never opens. Verify: tests check the dispatches and that list.
- [ ] 3.3 Rewrite "Check, show, confirm" and "Write and read back": paths, summary, decisions, left-out list and freeze lists in chat, `--check --draft` before each question, write with `--draft`, read back with `--compare`, and changes named by file and section. Verify: tests check the order and that no step prints the document.
- [ ] 3.4 Rewrite the copies and verify steps: bundle the boards the reader kept, dispatch a fresh `slice-verifier`, send corrections to the drafter for at most 2 rounds, then freeze, commit and mark the notes finished. Verify: tests check the order and the 2-round limit.
- [ ] 3.5 Update the skill's description, `allowed-tools` (`Agent`, `SendMessage`, `Edit` added) and version. Verify: `allowed-tools.test.mjs` and `python check_toolkit.py` pass.
- [ ] 3.6 Docs task: modified `wiki/user-guide/viewer/Story-Skills.md` (reviewing the draft files, notes, resuming) and modified `wiki/contributing/viewer/architecture/Story-Skills-Internals.md` (agents, working files, script options). Verify: `python scripts/check_docs.py` passes.

## 4. Design saves decisions and hands off

- [ ] 4.1 Add the notes step to `jois-story-design/SKILL.md`: save each decision, correction, deferral and accepted designer rule, with no artifact link, before the designer is resumed. Add `Write` and `Edit` to `allowed-tools`. Verify: `design-skill.test.mjs` checks the rule and the format, and `allowed-tools.test.mjs` passes.
- [ ] 4.2 Replace the closing line with the handoff: notes path, "start a new session in this folder", then the exact `/jois-story-plan` command last, and nothing at an early stop. Update the version. Verify: `design-skill.test.mjs` checks the order and the early stop.
- [ ] 4.3 Docs task: modified `wiki/user-guide/Story-To-Code.md` with the new session between design and plan, and the review by opening files. Verify: `python scripts/check_docs.py` passes.

## 5. Live check in the mock repo

- [ ] 5.1 Build the mock repo with `build-mock-repo.ps1 -Stage designed -Reset`, install the changed skills and agents there at project scope, confirm which copy loads, and run plan headless with the answers in the prompt. Verify: the slice is written, verified and frozen, the notes hold every answer, and the main session opened none of the files the spec lists.
- [ ] 5.2 Record the main session's context at the start, at the question and at the end, and compare the draft with the sample's recorded slice: criteria covered, failure branches, decisions kept. Verify: the numbers and the differences are in `design.md`, and the main session grew by less than 60k tokens from its first call.
- [ ] 5.3 Stop a second run after the checkpoint and start it again in a new session. Verify: it goes on from the notes and asks no settled question again.

## 6. Tests

- [ ] 6.1 Run the project's own test commands for the whole change and fix what fails: in `toolkit/`, `python check_toolkit.py` and `python -m pytest`, `node --test` over `toolkit/tests/story/*.test.mjs`, and in `viewer/`, `npm run lint`, `npm run typecheck` and `npm test`. Verify: each of these commands exits with code 0.
