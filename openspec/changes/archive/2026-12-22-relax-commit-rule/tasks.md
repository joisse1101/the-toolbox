# Tasks

## 1. Commit rule

- [x] 1.1 Rewrite `toolkit/rules/jois-git-commit-hygiene.md`. Replace "Never commit on your own" and "Apply flows" with one section that commits a finished, checked concern without asking, staged by explicit path. Print the short hash and the message after each commit, and the branch when one was created. On `main`, `master`, a detached HEAD or an unreadable branch name, create `<type>/<kebab-subject>` with `git switch -c` first, adding a number when the name exists. Add a section that never amends, rebases or resets a commit that `git branch -r --contains` lists. In "Push", drop "as for a commit" and keep everything else. Keep "One concern per commit", "Staging" and "Checks and message" as they are. Raise `metadata.version` to 2.0.0 and set `last_updated`. Verify: the rule has no "Apply flows" header and no "reply with <word> to commit".
- [x] 1.2 Update `toolkit/tests/test_commit_rule.py`. Drop the two "Apply flows" tests. Add tests that the rule commits without a word, creates a feature branch on a protected branch, never rewrites a commit a remote branch holds, and still needs the word for every push. Verify: `python -m pytest tests/test_commit_rule.py` from `toolkit/` passes.
- [x] 1.3 Docs task: modified wiki/user-guide/toolkit/Rules.md and modified wiki/user-guide/toolkit/Toolkit-Guide.md (the `jois-git-commit-hygiene` row). Say that commits need no word, a protected branch gets a feature branch, pushed commits are never rewritten, and pushes keep the word. Verify: `python scripts/check_docs.py` passes.

## 2. OpenSpec guidance blocks

- [x] 2.1 Rewrite the commit entry of `toolkit/skills/jois-init-docs-templates/opsx/openspec-opsx-apply-guidance.yml`. Commit a finished concern without a word when its tasks are done and nothing foreign is staged or edited. Run no test between groups. On `main`, `master` or a detached HEAD, follow the commit rule, which creates a feature branch. Never push. Drop the confirmation-word path. Verify: the block names no confirmation word.
- [x] 2.2 Rewrite `toolkit/skills/jois-init-docs-templates/opsx/openspec-opsx-archive-guidance.yml`. The archive commit is by explicit path without a word, following the commit rule, and is never pushed. Run mode (an argument ending in `run`) drops the word, answers which change with the name and syncs the specs without asking. The `decisions.md` entry stays. Verify: the block names no confirmation word and still holds "ends with the word run".
- [x] 2.3 Copy both new blocks into the `jois-init:opsx` sections of this repo's `openspec/config.yaml`, text for text, using the `openspec` skill for the edit. Leave the `jois-init:docs` sections untouched. Verify: `python -m pytest tests/test_init_block_check.py tests/test_init_docs_openspec.py` from `toolkit/` passes.
- [x] 2.4 Update the guidance tests in `toolkit/tests/test_commit_rule.py` and `toolkit/tests/test_apply_guidance.py` to the new text: no word in either block, run mode only answers and syncs, and both blocks never push. Verify: `python -m pytest tests/test_commit_rule.py tests/test_apply_guidance.py` passes.
- [x] 2.5 Docs task: modified wiki/contributing/toolkit/Task-Agent.md (the guidance and the apply clause) and modified wiki/user-guide/toolkit/Task-Recipes.md (step 3 of the OpenSpec recipe: `/opsx:archive` commits without the word). Verify: `python scripts/check_docs.py` passes.

## 3. Stage command

- [x] 3.1 Rewrite `toolkit/commands/jois-git/stage.md`. Each checked concern is committed without a word, its hash and message are printed, and the loop goes on until the tree is clean, then lists the commits. On a protected branch, create a feature branch first. Keep "never `--amend`", the skip list, the split procedure and the no-attribution message. Remove "When the user replies". Add `Bash(git switch -c:*)` and `Bash(git branch --show-current:*)` to `allowed-tools`. Update the description, and raise the version and date. Verify: the file names no confirmation word.
- [x] 3.2 Docs task: modified wiki/contributing/toolkit/Command-Details.md (the stage section) and modified wiki/user-guide/toolkit/Toolkit-Guide.md (the stage row), and step 1 of the PR recipe in modified wiki/user-guide/toolkit/Task-Recipes.md. Verify: `python scripts/check_docs.py` passes.

## 4. Apply command

- [x] 4.1 Change step 10 of `toolkit/commands/jois-code/apply.md`. A protected branch (empty, `main`, `master` or a failed read) creates a feature branch named after the slice, as the commit rule says, and goes on instead of stopping. Point at the rule's commit section instead of its "Apply flows" clause. Keep the stop with nothing committed for every other doubtful case. Add `Bash(git switch -c:*)` to `allowed-tools`. Update the description, and raise the version and date. Verify: the step no longer says "stop and say the branch is protected".
- [x] 4.2 Update `toolkit/tests/test_apply_command.py`: a protected branch creates a feature branch, `allowed-tools` holds `git switch -c` and no `git push`, and doubtful cases still stop with nothing committed. Verify: `python -m pytest tests/test_apply_command.py` passes.
- [x] 4.3 Docs task: modified wiki/contributing/toolkit/Task-Agent.md ("Committing a group": the protected-branch case) and modified wiki/contributing/toolkit/Command-Details.md (the apply section). Verify: `python scripts/check_docs.py` passes.

## 5. Archive command

- [x] 5.1 Change `toolkit/commands/jois-code/archive.md`. In step 8c and in step 7 of Cleanup mode, commit without a word on any branch, creating a feature branch named after the slice first on a protected one, and print the branch, hash and message. Remove both "name one confirmation word" paths. Rewrite the last sentence of the "Print no slash command line" rule to match. Add `Bash(git switch -c:*)` to `allowed-tools`. Raise the version and date. Verify: the file names no confirmation word.
- [x] 5.2 Update `toolkit/tests/test_archive_command.py`. Replace the assertions on "name one confirmation word" and "reply with <word> to commit" with assertions on the feature-branch path, for both the archive commit and the cleanup commit. Verify: `python -m pytest tests/test_archive_command.py` passes.
- [x] 5.3 Docs task: modified wiki/user-guide/Story-To-Code.md (the archive row), modified wiki/user-guide/viewer/User-Flows.md (step 4 of the archive flow) and modified wiki/contributing/toolkit/Command-Details.md (archive and cleanup). Verify: `python scripts/check_docs.py` passes.

## 6. Run command

- [x] 6.1 Change `toolkit/commands/jois-code/run.md`. Both branch checks say a run's commits belong on a feature branch, and to create one first. "Archive in run mode" keeps its two answers and drops the commit bullet. The stop "archive asks for the confirmation word" and the final lines name an old commit rule or old guidance blocks as the cause. Keep every write-pr and update-pr confirmation-word line. Raise the version and date. Verify: the file still names write-pr's and update-pr's confirmation word.
- [x] 6.2 Update `toolkit/tests/test_run_command.py`: run mode's archive bullets no longer hold the commit exception, and the PR stops still name the confirmation word. Verify: `python -m pytest tests/test_run_command.py` passes.
- [x] 6.3 Docs task: modified wiki/user-guide/toolkit/Task-Recipes.md (step 4 of the run recipe), modified wiki/user-guide/toolkit/Toolkit-Guide.md (the `run change` row) and modified wiki/contributing/toolkit/Command-Details.md (the run section). Verify: `python scripts/check_docs.py` passes.

## 7. Plan skill

- [x] 7.1 Rewrite "Ask whether to commit the plan files" in `toolkit/skills/jois-story-plan/SKILL.md` as "Commit the plan files". After the freeze, commit them without asking, keeping both git checks, the explicit staging, the pruned-copy deletion, the `.dc.html` exclusion and the older-ignore-block case. On a protected branch, create a feature branch named after the slice first. Print the hash and files, and say `user-stories.csv` is left to the user. Update "Close the run" so the run ends with the commit reply. Raise the skill's version. Verify: the skill no longer holds "Yes, commit" or "Not now".
- [x] 7.2 Update `toolkit/tests/story/plan-skill.test.mjs`: the commit section commits without a question, and still excludes `.dc.html` copies. Verify: `node --test toolkit/tests/story/plan-skill.test.mjs` passes.
- [x] 7.3 Docs task: modified wiki/user-guide/viewer/Story-Skills.md (the commit after the freeze) and modified wiki/user-guide/Story-To-Code.md (the plan row and the slice-folder paragraph). Verify: `python scripts/check_docs.py` passes.

## 8. Whole-change check

- [x] 8.1 Run the project's test commands for the whole change and fix any failure. Search `toolkit/`, `wiki/` and `openspec/specs/` for "reply with <word> to commit", "Apply flows" and "Yes, commit", and fix each hit left outside the archived history. Verify: `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test toolkit/tests/story/*.test.mjs` and `python scripts/check_docs.py` all exit 0.

## 9. Fix round 1 (from opsx:verify)

- [x] 9.1 Fix: the "One concern per commit" section still says "before presenting it" and "Present the first concern and offer the rest as following commits", in `toolkit/rules/jois-git-commit-hygiene.md`. Reword them to "before committing it" and "Commit the first concern, then the rest as following commits", and add a test in `toolkit/tests/test_commit_rule.py` that the section no longer says "Present". Verify: `python -m pytest tests/test_commit_rule.py` from `toolkit/` passes.
- [x] 9.2 Run the project's test commands and fix any failure. Verify: `cd toolkit; python check_toolkit.py; python -m pytest` (on pytest's default temp folder), `node --test toolkit/tests/story/*.test.mjs` and `python scripts/check_docs.py` all exit 0.

## Workflow follow-up

- Archive the change, which syncs the delta specs into `openspec/specs/`.
- After the merge, the user reinstalls the rule and the changed commands with `Install-Toolkit.ps1`, and runs `/jois-init:opsx` again in projects that use the `opsx` blocks.
- Next in the plan: `run-several-changes`.
