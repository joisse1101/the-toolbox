# Proposal

## Why

When a PR from the story-to-code flow fails review, nothing says how far back the work goes. A reviewer may find a real bug, or may ask for more than the stories they approved. A tool that simply does what each comment says, as `/steward` does, lets the scope grow without anyone deciding it. The frozen stories already fix the scope, so review needs to be measured against them.

## What Changes

### Sort each comment

A new manual command, `/jois-code:triage [<PR number>]`, reads the comments on the PR of a slice (the given PR, or the current branch's) and sorts each unresolved one by what it disagrees with. It finds the slice from the Scope blocks of the PR body, or from the slice folders on the branch.

- **Bug**: the code breaks an acceptance criterion of a frozen story. Evidence: the criterion id and its verdict in `validation.md`.
- **Quality**: the code breaks a project rule (`CLAUDE.md`, the rules or the wiki). Evidence: the rule or wiki line.
- **Story change**: the story itself is wrong, so a superseding story is drafted and offered through `jois-story-propose`, and the slice goes back to plan.
- **New scope**: the request is outside the stories' intent, so a new proposed story is drafted and offered the same way, and the PR is not held up. Evidence: the PR body's "Out of scope" list.

When it cannot tell a bug from new scope, it asks the user and never guesses toward more work. A reviewer who still insists after seeing the evidence is never overruled: the request becomes a story change or new scope, so the scope only changes through a story the user approves.

The sort is written to a local working file, `slices/<slice>/review-comments.md`, one entry per comment (id, own or teammate, class, evidence, status `open`, `fixed`, `proposed` or `replied`). It joins the table of files as `local` and `removed by archive`, and archive's cleanup mode removes it with the other working files.

### The user's comments and a teammate's

The command reads the comments, and the user's own login, with the host's API (`gh api` or `glab api`). A comment whose author is the user is the user's own, and any other is a teammate's. Bug and quality entries are written `open` for both, and the user's own need no question. For every comment the command drafts one reply that cites its evidence, shows them all, and posts nothing until the user types a confirmation word. One word covers the replies listed in that run.

### The loop back

`/jois-code:run` gains a stage row before all others: an open bug or quality entry of `review-comments.md` starts apply in fix mode, which now also takes those entries (not only `not met` claims) and marks them `fixed` after the fix commit. The run then validates, archives again (the record is rewritten for the new tested commit) and refreshes the open PR with `update-pr` instead of `write-pr`. Fix rounds from review count toward the run's cap of two per run, and a pending story change stops the run.

For that, `update-pr` loses `disable-model-invocation` and joins the commands that another command may start. It still waits for its confirmation word before any push.

## Capabilities

### New Capabilities
- `pr-review-triage`: the triage command, sorting review comments against the frozen stories and the project rules, the working file, the stories it proposes, the reply with evidence, and the confirmation before posting.

### Modified Capabilities
- `code-slice-run` (added by `autonomous-slice-run`): the run resumes from review comments sorted as bug or quality, shares its two-round cap, stops on a pending story change, and refreshes the open PR with update-pr.
- `toolkit-skills`: apply's fix mode (added by `autonomous-slice-run`) takes open review entries too, `update-pr` becomes model-startable (this reverses the requirement `land-pr-stack` adds that `update-pr` keeps its flag), and the triage command is listed.
- `plans-file-lifecycle`: the table gains `review-comments.md`, and triage links to it.
- `code-archive`: cleanup removes `review-comments.md` too.

## Impact

The change adds one command, `toolkit/commands/jois-code/triage.md`, and its test `toolkit/tests/test_triage_command.py` with mock comment fixtures under `toolkit/tests/fixtures/review-comments/` (authors `alice` and `bob`). It changes these files:

- `toolkit/commands/jois-code/run.md`, `apply.md` and `archive.md`
- `toolkit/commands/jois-git/update-pr.md`
- `toolkit/check_toolkit.py` (the startable list)
- `viewer/shared/skill-support/plans-files.ts`, `viewer/shared/guidelines/plans-files.md`, their generated copies under `toolkit/skills/*/`, and `toolkit/skills/jois-story-plan/remove-working-files.mjs`
- the text tests for run, apply, archive, the PR commands and the check script, and the plans-file tests

The docs change in `wiki/Story-To-Code.md`, which gains "When a PR fails review", on the command page, and in the command count of `wiki/toolkit/Toolkit-Guide.md` (seventeen to eighteen). No test calls a real host: the tests read the command text, and a live test uses a stub `gh` serving mock comments in the sample's mock repo under `.scratch/`.

It depends on two changes that are not archived yet. `autonomous-slice-run` supplies `code-slice-run`, apply's fix mode and the working files that survive until merge. `land-pr-stack` supplies the requirement about `update-pr` that this change replaces. Archive both first, in that order.
