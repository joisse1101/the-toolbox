# Tasks

## 1. Trial of an unattended slice session

- [x] 1.1 Ask the user before this task, because it costs real tokens (the sample's README estimates $4 to $5 for a whole walk). Build the sample at `planned` under `.scratch/` with `build-mock-repo.ps1`, then track `.plans/` in that mock repo and add a worktree to it. Start the existing `/jois-code:run slice habits/streaks` there with `claude --bg --permission-mode auto`, and with `claude -p` only when that fails. Verify that the slice reaches its archive commit, or record exactly what stopped it.
- [x] 1.2 Write the result into design.md under "A trial comes first": the start line that worked, whether a new worktree raises a trust question, what asked for a permission, the values that `claude agents --json` shows for working, waiting and ended, whether the last line can be read, and the cost. Verify that each of these has an answer. When neither way works, stop here and ask the user.

## 2. The Depends on line

- [x] 2.1 Add the line to `references/diagram-conventions.md` and `SKILL.md` of `jois-story-plan` (written on every draw, shown at the design checkpoint), and its check to `diagrams/checks.js` and `write-diagram.mjs`. Bump the skill's version. Verify by reading against the `plan-stories-skill` and `diagram-writer` deltas.
- [x] 2.2 Add tests under `toolkit/tests/story/` for `none`, a slice of another backlog, an unknown name, the slice itself, a cycle and a document without the line. Verify that every scenario of the `diagram-writer` delta has a test.
- [x] 2.3 Docs task: modified wiki/user-guide/viewer/Story-Skills.md (what plan writes about needed slices). Verify: `python scripts/check_docs.py` passes.

## 3. The queue scripts

- [x] 3.1 Write `toolkit/skills/jois-story-plan/read-slice-queue.mjs` with the states, order, starting points and `--needs` of design.md. Verify by reading it against "How a state is decided" and the first five requirements of `code-slice-queue`.
- [x] 3.2 Add `toolkit/tests/story/read-slice-queue-*.test.mjs`, which build small git repos in a temp folder: a chain, a merged slice, a ready stack, a branch with another name, a `wip` tip, a moved branch, a cycle, two needs without a shared branch, a `TBC` decision and ignored slices. Verify that each row of the state table has a test and that no test changes the repo it reads.
- [x] 3.3 Write `wait-for-session.mjs` with the values found in 1.2, and its test with a stub `claude` program for working, waiting, ended and unknown sessions. Verify that the test ends within seconds, by passing a short poll time.

## 4. Run without a PR stage

- [x] 4.1 Add `--no-pr` to the slice form in `toolkit/commands/jois-code/run.md` (argument, end of the loop, stops, last line, answers read from `decisions.md`) and bump the version. Verify by reading it against the `code-slice-run` delta.
- [x] 4.2 Extend `toolkit/tests/test_run_command.py` with one test per scenario of that delta. Verify that the existing tests of the slice form are unchanged.
- [x] 4.3 Let `toolkit/commands/jois-code/archive.md` accept a `TBC` design decision that `decisions.md` answers, write the choice as the decision, and bump the version. Add tests to `toolkit/tests/test_archive_command.py`. Verify by reading it against the `code-archive` delta. (Added during the build: archive refused such a slice, so an answer from the check message had no effect.)

## 5. The queue command

- [x] 5.1 Write `toolkit/commands/jois-code/run-slices.md`: project checks, the check message, the build worktree, the start and wait of a session, blocked slices, new plans, the ready list, `status` and resuming. Give it only the tools it needs, with no push and no `gh` or `glab`. Verify by reading it against every requirement of `code-slice-queue`.
- [x] 5.2 Add the hand-over for the word `slices` to `take-it-away.md`, add the new command to `MODEL_STARTABLE_COMMANDS` in `toolkit/check_toolkit.py`, and bump the version. Verify that the allowed tools of `take-it-away.md` are unchanged.
- [x] 5.3 Add the exceptions to `toolkit/rules/jois-env-subagents.md` and `toolkit/rules/jois-git-commit-hygiene.md`, and bump both versions. Verify by reading them against the two rule deltas.
- [x] 5.4 Add `toolkit/tests/test_run_slices_command.py` with one test per requirement, and extend `test_take_it_away_command.py`, `test_check_toolkit.py` and `test_commit_rule.py`. Verify that each changed requirement has a test.
- [x] 5.5 Docs task: modified wiki/user-guide/Story-To-Code.md (building several slices), modified wiki/user-guide/toolkit/Task-Recipes.md (from planned slices to a cleared stack), modified wiki/user-guide/toolkit/Toolkit-Guide.md (rows for the command and `--no-pr`) and modified wiki/contributing/toolkit/Command-Details.md (what the queue does and refuses, and the result of the trial). Verify: `python scripts/check_docs.py` passes.

## 6. Integration check

- [x] 6.1 Try the queue in a mock repo under `.scratch/` with three small tracked slices, two in a chain and one independent. Replace the slice session with a stub that commits a finished slice, blocks, or waits for input. Verify the order, the branch starts, the `wip` commit, a slice added during the run, a resumed run, the ready list and that the mock checkout is unchanged.
- [x] 6.2 Ask the user before this task, because it costs real tokens. Run the queue once with real sessions on two small slices in that mock repo. Check first which copy of the commands a session loads, and ask before any write to `~/.claude`. Verify that both slices end ready with no push, and record in Command-Details.md what was seen and what stayed unchecked.
- [x] 6.3 Run the project's test commands and complete any fixes the failures need. Verify: from `toolkit/`, `python check_toolkit.py` and `python -m pytest` pass in the project's `.venv`; `node --test` passes for `toolkit/tests/story/*.test.mjs`; and `python scripts/check_docs.py` passes from the repo root.
