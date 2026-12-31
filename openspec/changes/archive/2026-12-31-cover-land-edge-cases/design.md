# Design

## Context

The push half of `land`'s hook starts with `git(\.exe)?\s+push\b`. The hook reads the tool call as JSON, so a double quote in the command appears as `\"`. The real-git tests are in `toolkit/tests/test_land_merge_update.py`, whose helpers follow the steps of `land.md` and where the test plays Claude.

## Goals / Non-Goals

**Goals:**
- Close the gap for options between `git` and `push`.
- Show with real git that each of the three cases ends without a push.

**Non-Goals:**
- No change to `write-release` or to the agents' hooks. They have the same gap, but the user asked for `land`.
- No protection against a push hidden in a script, an alias or a variable.

## Decisions

**Allow only options between `git` and `push`.** After `git(\.exe)?` the pattern takes an optional closing quote and then any number of git options:
- an option with a separate value: `-C`, `-c`, `--git-dir`, `--work-tree`, `--namespace`, with a value that is plain, in single quotes (`\x27`) or in JSON-escaped double quotes;
- any other word that starts with `-`.

Then `\s+push\b` and the rest as it is. A looser "anything up to push" would block harmless calls such as `git log --grep push -d`. The pattern must follow the rule of `fix-merge-block-hook`: no text that bash changes, so `\x5C` and `\x22`. The merge half stays equal to that of `update-pr`.

**No merge commit to start from.** The default branch edits a line that PR 1 also edits. PR 2 merges the default branch and solves the conflict. The default branch then takes its edit back, so PR 1 squash-merges cleanly without ever merging the default branch. No commit of PR 1 then holds the common commit, and `land` must stop.

**Failing docs check.** The mock repo holds a small Python docs check, committed on the default branch, that fails when the page has a certain word. The test runs it with the temporary worktree as current folder, so that it reads the resolved page and not the user's copy. A failing and a passing page show that the check reads the right file. A helper publishes only when all checks of "Resolve a conflict" pass.

**Renamed file.** Three cases:
- The default branch renamed a code file that the request edits: git merges it cleanly under the new name. The own-changes check runs with `--no-renames`, so it sees different files before and after and asks for the word.
- The same for a docs page that both sides also edited on the same line: git reports a content conflict under the new name. Leaving out only that name still shows a difference, so nothing is pushed without the word.
- The request renamed a file that the default branch did not touch: the update is unchanged.

The tests state what must be true for the user (nothing is pushed without the word). When git behaves otherwise than written here, correct `land.md` so that it stops, and record it in the task's result.

## Risks / Trade-offs

- [A rename on the default branch asks for the word although nothing is wrong] → It is the safe side, and it is rare.
- [The longer pattern gets slow on long input] → The options are anchored between `git` and `push`. A test runs it on a long command and expects an answer well under a second.
