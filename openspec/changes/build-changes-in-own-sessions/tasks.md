# Tasks

## 1. Share the git reading of the slice queue

- [x] 1.1 Move the readers that are not about slices (git calls, path compare, refs, default branch, objects, build worktree, Claude sessions) from `toolkit/skills/jois-story-plan/read-slice-queue.mjs` to a new `queue-git.mjs` beside it, and keep every export that tests or scripts use. Verify: `node --test toolkit/tests/story/read-slice-queue-*.test.mjs` passes with no test edited.

## 2. Read the change queue

- [x] 2.1 Add `read-change-queue.mjs` as design "Reading the queue" says: states, `Depends on:` lines from `proposal.md`, order, starting points and the errors that stop, reusing `diagrams/slice-queue.js`. Verify: a new `toolkit/tests/story/read-change-queue.test.mjs` on temporary repos covers each row of the state table, each error, a stack of two, a need that is ready but not named, and `add-a` beside `re-add-a`.
- [x] 2.2 Add the facts for the check message and the ready list: pairs that share a capability, a user's copy that differs from the branch, uncommitted files outside `openspec/changes/`, commits the default branch lacks, and per ready change its base, commits and `decisions.md` bullets. Verify: tests in the same file cover each fact, and one test shows that the script writes nothing.
- [x] 2.3 Add the command line: names, `--json`, plain text output, exit 1 on an error that stops and 2 on a wrong call. Verify: tests cover the exit codes and a call without names.

## 3. Copy and remove a proposal

- [x] 3.1 Add `change-proposal.mjs copy <name> --to <folder>`. Verify: a new `toolkit/tests/story/change-proposal.test.mjs` covers an untracked folder, a tracked one, an ignored file that is left out, an interrupted copy that is finished, and the refusal when the target holds a different file.
- [x] 3.2 Add `change-proposal.mjs remove <name> --commit <hash>`, all or nothing. Verify: tests cover the removal, a difference in line endings only, and a refusal that leaves every file for each of: edited file, extra file, ignored file, tracked file, staged file, link, unknown commit and a name such as `../x`.

## 4. The unattended change form

- [ ] 4.1 Add `--unattended` to the change form of `toolkit/commands/jois-code/run.md`: no questions, answers from `decisions.md`, the last line, waiting for agents and the bullet for verify's warnings before archive. Name the flag in the description and raise the version. Verify: new tests in `toolkit/tests/test_run_command.py` cover each scenario of the `code-change-run` delta, and the tests of the change form still pass.

## 5. The run-changes command

- [ ] 5.1 Write `toolkit/commands/jois-code/run-changes.md` with the arguments, project checks, check message, build worktree, start of a change (branch, copy, proposal commit, removal, answers commit, session), waiting, blocked change, end, ready list, `status` and resuming. Allow only the tools it needs, with no push and no `rm`. Verify: a new `toolkit/tests/test_run_changes_command.py` covers each requirement of the `code-multi-change-run` delta, and that the flags of the start line equal those in `run-slices.md`.
- [ ] 5.2 Add the command to `MODEL_STARTABLE_COMMANDS` in `toolkit/check_toolkit.py` and to the comment above it. Verify: `python check_toolkit.py` in `toolkit/` passes, and a test in `test_check_toolkit.py` covers the new entry.
- [ ] 5.3 In `run-slices.md`, name the branch when a session works in the build worktree on something that is no slice. Verify: a test in `test_run_slices_command.py` covers the sentence.
- [ ] 5.4 Name `/jois-code:run-changes` in the exceptions of `toolkit/rules/jois-git-commit-hygiene.md` and `toolkit/rules/jois-env-subagents.md`, and raise their versions. Verify: `test_commit_rule.py` checks the new name and no longer the old one.

## 6. Hand over from take-it-away and remove run changes

- [ ] 6.1 In `take-it-away.md`, add the word `changes`, the plans that already exist, the looser check of the working tree, the check for `jois-code:run-changes` and the hand-over with its resume line. Verify: `test_take_it_away_command.py` covers each scenario of the `code-take-it-away` delta.
- [ ] 6.2 Replace "The changes form" in `run.md` with the lines that name `/jois-code:take-it-away changes` and start nothing, remove `--approved` and the tools only that form used, and move or remove its tests. Verify: `test_run_command.py` checks the pointer, and a search for `run changes` in `toolkit/` finds only that pointer and its test.
- [ ] 6.3 Docs task: modified wiki/contributing/Workflow.md, modified wiki/contributing/toolkit/Command-Details.md, modified wiki/user-guide/toolkit/Task-Recipes.md, modified wiki/user-guide/toolkit/Toolkit-Guide.md. Describe the two words of `take-it-away`, `run-changes`, `--unattended`, where a proposal goes and when its copy is removed, and that the plan skill is needed. Mark a live run of the new command as unchecked. Verify: `python scripts/check_docs.py` passes, and no page describes `run changes` as working.

## 7. Final check

- [ ] 7.1 Run the project's test commands for the whole change and fix any failure. Verify: in `toolkit/`, `python check_toolkit.py` and `python -m pytest` pass, and `node --test toolkit/tests/story/*.test.mjs`, and from `viewer/`, `npm run lint` pass.

## Workflow follow-up

- After the merge the user reinstalls the `jois-code` commands, the `jois-story-plan` skill and both rules with `Install-Toolkit.ps1`.
- Then run `/jois-code:take-it-away changes` once on two small changes in a mock repo under `.scratch/`, the second needing the first, and record the result in Command Details.
