# Proposal

## Why

`/jois-code:run` carries a planned slice from apply to a PR-ready branch, but an OpenSpec change still needs the user to type `/opsx:apply`, check the result and type `/opsx:archive`, and then answer the archive's confirmation word. This is the second of three changes toward running OpenSpec changes unattended: the user does the human stages (explore and propose), Claude carries apply, a code check, fixes and archive to a branch that is ready for review, and the user reviews, opens the PR and merges.

## What Changes

- `/jois-code:run change <name>` is a second form of the run. The slice form is unchanged. A bare word stays a slice name, as today.
- The change form starts three stages in turn with the Skill tool in the main session: `opsx:apply`, then `opsx:verify` (OpenSpec's own read-only check that the code matches the change's tasks, specs and design), then `opsx:archive` in run mode.
- Before the first stage the run refuses `main`, `master` and a detached HEAD, a change that does not exist or is already archived, a change that fails `openspec validate --strict`, and a machine where `opsx:verify` is not installed. For the last it says how the user turns verify on: `openspec config profile`, then `openspec update`.
- At the start the run says once which model pair suits one change: a Sonnet session with Opus as the advisor, set with the built-in `/advisor`. The command cannot set either.
- Each CRITICAL issue verify reports becomes one fix task, appended to the change's `tasks.md` as a new group that ends with the test task. The run then starts `opsx:apply` and `opsx:verify` again. Fix rounds stop at two per run. A CRITICAL issue left after the second round stops the run before archive and names the issue. Warnings and suggestions never become tasks: they go to the final summary.
- The run logs each choice it makes for the user in `openspec/changes/<name>/decisions.md`, in the same bullet format as the slice run. The file moves with the folder when the change is archived.
- In run mode `opsx:archive` asks nothing: it syncs the delta specs into the main specs, archives the change and commits without the confirmation word, on a branch other than `main` or `master` only. A manual `/opsx:archive` still asks for the word.
- The commit rule's list of flows that commit without the word gains this one case: `opsx:archive` started by `/jois-code:run`. Every other archive of an OpenSpec change still needs the word.
- The change form never starts write-pr. It ends with a summary of the branch: its commits since `main`, verify's warnings and suggestions, the fix rounds and the logged decisions, and it says the next steps are the user's review, then `/jois-git:write-pr`.
- The run keeps no state in the conversation: the change folder (ticked tasks, or the folder under `openspec/changes/archive/`) says which stage is next, so running the command again resumes. Verify writes no file, so a resumed run simply runs it again.
- Not in scope: several changes in one run (the third change), and calling `/jois-code:validate change` or `/jois-code:review` from the run. Both stay available by hand.

## Capabilities

### New Capabilities

- `code-change-run`: the change form of `/jois-code:run`, which drives one OpenSpec change through apply, verify, fix rounds and archive to a branch ready for review.

### Modified Capabilities

- `code-slice-run`: the run accepts `change <name>` as a second form and hands it to the change form, instead of taking only a slice.
- `toolkit-coding-standards`: the commit rule's exceptions add `opsx:archive` started by `/jois-code:run`, and the opsx commands' deference to the rule allows that one case.
- `toolkit-skills`: the archive guidance that `/jois-init:opsx` writes states when a run's archive commits without asking and which answers it gives to archive's questions.

## Impact

- `toolkit/commands/jois-code/run.md`: the change form, its checks, stage table, fix rounds, stops and summary, and new allowed tools (`openspec validate`, `openspec list`, `git log`, and `Write` or `Edit` only for a change's `tasks.md` and `decisions.md`).
- `toolkit/rules/jois-git-commit-hygiene.md`: the Apply flows list.
- `toolkit/skills/jois-init-docs-templates/opsx/openspec-opsx-archive-guidance.yml` and the same block in this repo's `openspec/config.yaml`.
- `toolkit/tests/test_run_command.py`, `test_commit_rule.py` and `test_apply_guidance.py`.
- The change form needs the `openspec` CLI and the `opsx:verify` workflow, which the user turns on in their OpenSpec profile. The slice form needs neither.
- Projects that installed the opsx guidance get the new archive block when they run `/jois-init:opsx` again. An installed copy of the run and the rule changes only after the user reinstalls the toolkit, and the two must be reinstalled together.

Wiki pages:

- modified wiki/Workflow.md
- modified wiki/toolkit/Toolkit-Guide.md
- modified wiki/toolkit/Command-Details.md
- modified wiki/toolkit/Rules.md
- modified wiki/toolkit/Task-Recipes.md
