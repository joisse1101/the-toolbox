# Tasks

## 1. Work out and read the stack

- [x] 1.1 In `toolkit/commands/jois-git/write-pr.md`, add the "Stack mode" section with its forms (`stack`, `stack <branch> ...`), how the branches and bases are found, what holds a branch back and how each branch's files are read. Point to it from step 1, where the command asks the one question on a stacked branch. Add the git read commands it needs to `allowed-tools`. Verify by reading it against the first four requirements, "A branch that is not ready is held back" and "Evidence comes from each branch" of the `pr-stack-opening` spec.
- [x] 1.2 Add tests to `toolkit/tests/test_pr_commands.py` for those requirements, and check that the sections shared with `update-pr.md` are still identical. Verify that each of those requirements has a test that names its rule.
- [x] 1.3 Add `toolkit/tests/test_write_pr_stack_git.py` in the style of `test_land_range_diff.py`: real git in `tmp_path`, running the exact git commands of the section for a chain, a fork, an independent branch and two branches at one commit. Verify that each case asserts the base that the section's rule gives.

## 2. Present, move and open

- [x] 2.1 Extend the section with the presentation (stack table first, one word), the move of an unpublished branch, the push and creation order, the stop above a failure and what a rerun does. Exempt stack mode from the grouping step and from the stop on an open PR. Bump `version` and `last_updated`. Verify by reading it against the remaining requirements and the `toolkit-skills` delta.
- [x] 2.2 Extend both test files: the wording of the one word and of the stop, and with real git a squash-merged base, a conflict that restores the old tip, a branch that was already pushed and a branch checked out in another worktree. Verify that each scenario of "An unpublished branch is moved after its base was merged" has a test.
- [x] 2.3 Docs task: modified wiki/user-guide/toolkit/Toolkit-Guide.md (the `write-pr` row), modified wiki/user-guide/toolkit/Task-Recipes.md (opening the PRs of a stack in one go, then clearing it with `land`) and modified wiki/contributing/toolkit/Command-Details.md (stack mode, and the untested assumption about stacks removed). Verify: `python scripts/check_docs.py` passes.

## 3. Integration check

- [x] 3.1 Try the command in a mock repo under `.scratch/` with a local bare remote, three stacked mock branches, and stub `gh` and `glab` programs that record their calls and reach no network. Load the edited copy at project scope under a test name, because a global copy loads first. Run it once per host and once after a mock squash merge of the lowest branch. Verify that nothing is pushed before the word, that the recorded calls have the right head and base, and that the branch names are unchanged. Record in Command-Details.md what was seen and what stayed unchecked.
- [x] 3.2 Run the project's test commands and complete any fixes the failures need. Verify: from `toolkit/`, `python check_toolkit.py` and `python -m pytest` pass in the project's `.venv`, and `python scripts/check_docs.py` passes from the repo root.
