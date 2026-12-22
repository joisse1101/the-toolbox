# Proposal

## Why

Today every commit Claude makes waits for the user's confirmation word, apart from three named apply flows. A commit stays on the user's machine until it is pushed, so the word guards nothing that a push does not guard again. It also stops every longer unattended run, which is the first step towards a "take it away" hand-off: the user explores an issue with Claude, agrees the plan, and Claude proposes, builds and archives the changes on its own up to the push.

## What Changes

- **BREAKING** The `jois-git-commit-hygiene` rule no longer asks for a confirmation word before a commit. Claude commits a finished concern by itself once the project's checks pass, and prints the short hash and the message after each commit.
- The rule keeps its other limits: one concern per commit, staging by explicit path, no commit while the build, type-check or tests fail, and the `type(scope): subject` message.
- A commit on `main`, `master` or a detached HEAD is not made there. Claude first creates a feature branch named after the work, then commits on it.
- Claude never amends, rebases or resets a commit that a remote branch already holds, because undoing it would need a force-push.
- A push keeps the confirmation word in every flow, with the existing `/jois-git:land` exception for an unchanged restack. Posting PR replies (`/jois-code:triage`), creating an issue (`/jois-git:write-issue`) and publishing a release (`/jois-git:write-release`) keep their words too, because they reach outside the machine.
- The rule's "Apply flows" exception list is removed, because every flow now commits the same way.
- `/jois-git:stage` commits each concern as soon as it is staged and checked, and repeats until the tree is clean, then lists the commits.
- `/jois-code:apply` creates a feature branch on a protected branch instead of stopping. Its stop with nothing committed stays for the doubtful cases, such as foreign changes in the tree.
- `/jois-code:archive` commits its archive and its cleanup deletions without a word on any branch, creating a feature branch first on a protected one.
- The `opsx` apply and archive guidance (the template blocks that `/jois-init:opsx` writes, and this repo's `openspec/config.yaml`) commits without a word. Archive's run mode keeps only its two answers: which change, and syncing the specs.
- `jois-story-plan` commits the plan files after the freeze without asking "Commit the plan files?".
- `/jois-code:run` keeps its branch check before the first stage. Its stated reason changes from "apply and archive commit only on another branch" to "a run's commits belong on a feature branch".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-coding-standards`: the commit approval requirement becomes commits made without asking on a feature branch, which never rewrite pushed history. The opsx commands follow that rule.
- `toolkit-skills`: the apply orchestrator branches off a protected branch instead of stopping for the word. Its front matter allows creating a branch. The apply and archive guidance commit without a word, and archive's run mode keeps only its two answers.
- `jois-stage`: stage commits each checked concern without a word.
- `code-archive`: the archive commit and the cleanup commit no longer stop for the word on a protected branch, and create a feature branch first.
- `plan-stories-skill`: plan commits the plan files after the freeze instead of asking.

## Impact

- Rule: `toolkit/rules/jois-git-commit-hygiene.md`.
- Commands: `toolkit/commands/jois-git/stage.md`, `toolkit/commands/jois-code/apply.md`, `toolkit/commands/jois-code/archive.md` and `toolkit/commands/jois-code/run.md`.
- Skills and templates: `toolkit/skills/jois-story-plan/SKILL.md`, `toolkit/skills/jois-init-docs-templates/opsx/openspec-opsx-apply-guidance.yml`, `toolkit/skills/jois-init-docs-templates/opsx/openspec-opsx-archive-guidance.yml`, and the matching `jois-init:opsx` blocks of this repo's `openspec/config.yaml`.
- Tests: `toolkit/tests/test_commit_rule.py`, `test_archive_command.py`, `test_run_command.py` and `toolkit/tests/story/plan-skill.test.mjs`, plus any stage or apply test that matches the old wording.
- Installed copies: the global rule in `~/.claude/rules/` and the global commands change only when the user reinstalls them with `Install-Toolkit.ps1`. An older copy still asks for the word, which is stricter and harmless. Projects pick up the guidance blocks by running `/jois-init:opsx` again.
- Unchanged: `write-pr`, `update-pr`, `land`, `triage`, `write-issue` and `write-release` keep their confirmation words.

Wiki pages:
- modified wiki/user-guide/toolkit/Rules.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/user-guide/toolkit/Task-Recipes.md
- modified wiki/user-guide/Story-To-Code.md
- modified wiki/user-guide/viewer/Story-Skills.md
- modified wiki/user-guide/viewer/User-Flows.md
- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/contributing/toolkit/Task-Agent.md
