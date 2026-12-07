# Tasks

## 1. Commit rule and model-startable commands

- [x] 1.1 In `toolkit/rules/jois-git-commit-hygiene.md`, name `/jois-code:archive` beside `/jois-code:apply` in the apply-flow exception (wiki commit and cleanup delete commit, branch other than `main` or `master`, never a push), without restating archive's conditions; raise its `metadata.version` and `last_updated`. Verify: `toolkit/tests/test_commit_rule.py` gains a test that the rule names both commands and still says no other command shares the exception, and it passes.
- [x] 1.2 In `toolkit/check_toolkit.py`, add `commands/jois-code/apply.md`, `commands/jois-code/archive.md` and `commands/jois-git/write-pr.md` to `MODEL_STARTABLE_COMMANDS` and update its comment to say the run command starts them. Verify: `toolkit/tests/test_check_toolkit.py` gains a case that a new `run.md` without the flag fails and the three listed files pass without it.
- [x] 1.3 Update `wiki/toolkit/Rules.md` to describe the archive exception next to apply's. Verify: `python scripts/check_docs.py` passes.

## 2. File lifecycle

- [x] 2.1 In `toolkit/skills/jois-story-plan/references/plans-files.md`, add a `slices/<slice>/decisions.md` row (`local`, `removed by archive`, written by `/jois-code:run` and by apply and archive in run mode), and say that `removed by archive` means archive's cleanup mode after the PR merges. Verify: `node --test toolkit/tests/story/plans-files-writers.test.mjs toolkit/tests/story/plans-files-links.test.mjs` passes, with the writers test extended to expect the new row.
- [x] 2.2 Check that the `.gitignore` block printed by the plan skill's script ignores `decisions.md` as a `local` file. Verify: the status-matches-the-table test in `plans-files-writers.test.mjs` covers `decisions.md` and passes.
- [x] 2.3 Update `wiki/viewer/architecture/Data-Folder.md` with the new file and the changed removal time. Verify: `python scripts/check_docs.py` passes.

## 3. Archive

- [x] 3.1 In `toolkit/commands/jois-code/archive.md`, drop `disable-model-invocation`, add to the description that it is started only by the user or by `/jois-code:run`, add `Bash(git commit:*)`, `Bash(git fetch:*)` and `Bash(git cat-file:*)` to `allowed-tools`, and raise `metadata`. Verify: `toolkit/tests/test_archive_command.py` asserts the new front matter and that `git push` is still absent.
- [x] 3.2 Add run mode (argument word `run`): skip the map approval (step 5), the row and diff approvals (steps 6 and 7) and the known-limits question (step 8a, keep in `ARCHIVED.md`), add a part beside an existing section on the same ground, append each choice to `decisions.md`, and still stop on a wiki contradiction no row covers and on a `review.md` that does not settle the review. Verify: `test_archive_command.py` gains tests for each skipped question, each logged choice and both stops.
- [x] 3.3 Remove the delete from archiving: drop step 8c from the normal run, keep the working files, stage only the wiki pages, `ARCHIVED.md` and `source.json`, and commit them by itself on a named branch other than `main` or `master` after the docs check passes (word on `main`, `master` or a detached HEAD; stop on a hook rejection). Update the Rules and Resuming sections to match. Verify: `test_archive_command.py` covers the commit conditions, the stop on `main` and that no delete runs during archiving.
- [x] 3.4 Add the cleanup mode (`/jois-code:archive cleanup [<backlog>/<slice>]`): `git fetch`, treat the slice as merged when `git cat-file -e origin/<default>:<path>/ARCHIVED.md` succeeds (ask once when git ignores `ARCHIVED.md`), run `remove-working-files.mjs` with `decisions.md` added to its list, ask "Delete them" or "Keep them", and commit tracked deletions as `chore(plans): reduce archived slice <backlog>/<slice>` on a feature branch or stop at the word on `main`. Verify: `test_archive_command.py` covers merged, not merged, ignored record, tracked, untracked, keep and unknown file; the plan skill's script test covers `decisions.md` in its list.
- [x] 3.5 Update `wiki/toolkit/Command-Details.md` for archive's run mode, its own commit and the cleanup mode. Verify: `python scripts/check_docs.py` passes.

## 4. Apply

- [x] 4.1 In `toolkit/commands/jois-code/apply.md`, drop `disable-model-invocation`, say in the description that it is started only by the user or by `/jois-code:run`, and raise `metadata`. Verify: `toolkit/tests/test_apply_guidance.py` (or a new apply-command test) asserts the front matter and that `git push` is still absent.
- [x] 4.2 Add run mode (argument word `run`): at the earlier-edits question of step 3, keep the edits without asking and append the files and group to `decisions.md`; every other question and stop stays. Verify: a test asserts the run-mode branch and that the manual path still asks.
- [x] 4.3 Add fix mode (argument word `fix`): refuse when `validation.md` is missing or its tested commit is not current, say "nothing to fix" when no claim is `not met`, otherwise dispatch one fix group to `task-applier` with each claim, its task and evidence, run the review step and the test task once, commit under the group conditions with a `fix(<scope>): ...` message, and leave `tasks.md` unchanged. Verify: tests cover the three cases and that fix mode never edits a task line.
- [x] 4.4 Update `wiki/toolkit/Task-Agent.md` for the run and fix modes. Verify: `python scripts/check_docs.py` passes.

## 5. Write-pr and update-pr

- [x] 5.1 In `toolkit/commands/jois-git/write-pr.md`, drop `disable-model-invocation`, say in the description that Claude starts it only when the user asks or as the PR stage of `/jois-code:run`, keep the confirmation word before any push, and raise `metadata`. Verify: `toolkit/tests/test_pr_commands.py` asserts the front matter, that the word rule is still present and that `update-pr.md` still carries the flag.
- [x] 5.2 Add to the shared PR body sections of both `write-pr.md` and `update-pr.md` a "Scope" subsection (stories with AC ids in scope; open questions and rules with no `Verify:` line out of scope, from `UC-<slice>.md`; story Titles only for a reduced slice) and a "Decisions made without review" subsection (one bullet per `decisions.md` entry, left out when there is none). Verify: `test_pr_commands.py` covers both subsections and `python toolkit/check_toolkit.py` reports the shared sections identical.
- [x] 5.3 Update the PR commands part of `wiki/toolkit/Command-Details.md`. Verify: `python scripts/check_docs.py` passes.

## 6. Run command

- [x] 6.1 Create `toolkit/commands/jois-code/run.md` with `disable-model-invocation: true`, `metadata`, `allowed-tools` limited to `Skill`, `Read`, `Glob`, `Write(**/slices/*/decisions.md)`, `Edit(**/slices/*/decisions.md)`, `Bash(git status:*)`, `Bash(git rev-parse:*)`, `Bash(git branch --show-current:*)`, `Bash(node *jois-story-plan*read-diagrams.mjs*)` and `AskUserQuestion`, and the slice-finding rules of apply. Verify: a new `toolkit/tests/test_run_command.py` asserts the front matter, the absence of `git commit` and `git push`, and that `python toolkit/check_toolkit.py` passes.
- [x] 6.2 Write the loop: reread the folder before each stage and pick it by the table's rules, check the Artifact tool when a task has a `Design:` line, start apply and archive with the word `run`, run at most two fix rounds through apply's fix mode, stop on stale, `could not test`, `blocked:`, a failure or a question with no default, and end at write-pr's confirmation word. Verify: `test_run_command.py` covers each stage choice, each stop and the round cap.
- [x] 6.3 Write the decision log rules: one bullet per skipped question (stage, question, choice, reason), no file when nothing was decided, and a link to the file table. Verify: `test_run_command.py` covers the entry format and the link; `plans-files-links.test.mjs` passes with `run.md` added to its list.
- [x] 6.4 Update `wiki/Story-To-Code.md`: a section on the run command and its stops, the stage list and file table for archive's kept files and cleanup, and a "Which command is next" row for a slice whose `ARCHIVED.md` is on `origin/main` while its working files remain (run cleanup). Also add the run command to `wiki/toolkit/Command-Details.md` and `wiki/toolkit/Toolkit-Guide.md`. Verify: `python scripts/check_docs.py` passes.

## 7. Integration

- [x] 7.1 Ask the user before this task, because it costs model tokens: build the sample at the planned stage with `toolkit\sample\story-to-code\build-mock-repo.ps1 -Stage planned -Reset`, reinstall the changed commands and the run command at project scope with `toolkit\install\Install-Toolkit.ps1 -Scope project -Path .scratch/mock-app -Command jois-code -Force` (and `-Command jois-git`), and have the user run `/jois-code:run` interactively in `.scratch/mock-app/`. Verify: the run ends at write-pr's confirmation word with the code, fix and archive commits on the branch, `decisions.md` listing archive's choices and the working files still present; then `node --test toolkit/tests/story/sample-stages.test.mjs` passes. Result (headless Sonnet, commands installed as `jois-code-test` and `jois-git-test` because the global copies load first): the first run stopped after apply, because apply's "stop" ended the run; fixed so a stage hands back to the run. The second run went on through archive (own commit, 8 bullets in `decisions.md`, working files kept) to write-pr, which stopped before any push because the mock repo has no `origin` remote, so no confirmation word was reached. `sample-stages.test.mjs` passes.
- [x] 7.2 Run the project's test commands for the whole change and fix what fails: `python toolkit/check_toolkit.py` and `python -m pytest` from `toolkit/` through the project `.venv`, `node --test toolkit/tests/story/*.test.mjs`, `node --test toolkit/tests/protect/*.test.mjs`, `npm test` and `npm run lint` from `viewer/`, and `python scripts/check_docs.py`. Verify: every command exits with code 0.

## Workflow follow-up

- Reinstall the changed commands, the run command and the commit rule globally with `Install-Toolkit.ps1` after the user agrees, because that writes to `~/.claude`.
- Archive the change after the PR review.
