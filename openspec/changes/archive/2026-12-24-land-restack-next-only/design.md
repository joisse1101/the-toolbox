# Design

## Context

See proposal.md for the motivation. Today `land` takes the last head commit of the merged PR as `<old-base>` and tests whether the upper branch holds it. When it does not, step 4 reads that as "already restacked" and only changes the PR's base.

That test holds only because every PR above is rebased after each merge. Once PR 3 waits, it still holds PR 2's commits from before PR 2's restack. The test then fails, and PR 3 would be retargeted without a rebase. So the old-base rules have to change together with the skipped restack.

`update-pr` uses `<old-base>` without saying how to find it, so it has the same gap.

What was checked on real data:

- **Known:** the final commits of PRs 234 and 235 have no pull-request CI run. PR 241 got its run only after it was closed and reopened. All three conflicted with their old base at the push. PR 218 was landed the same way, and its restacked commit did get a run.
- **Known:** the rules below find the right old base for 234 (never-rebased base) and for the original 235 (rebased base).
- **Assumed:** the conflict with the old base is what made GitHub skip the runs. A base change alone starts no run with the default `pull_request` events.
- **Unchecked:** the field names of the merge commit in `glab mr list -F json`.

## Goals / Non-Goals

**Goals:**

- One CI run per restack, on the commits that will merge.
- An old base that does not depend on this clone's history, so a run from another clone works.
- No commit of the user is dropped without a report.

**Non-Goals:**

- Cleaning up the diff that a waiting PR shows on the host.
- Changing any CI workflow.
- Changing how `write-pr` moves an unpublished branch in stack mode. It has its own old-base rule.

## Decisions

### Mark only a PR whose base has merged

A PR is marked when its base branch is the head branch of a landing (a PR merged into the default branch), or when its base is the default branch and it still shares a commit with a landing that is not on the default branch. The second case covers a host that changed the base itself.

The shared commit is tested with `git merge-base <last-head> <branch>`: the result must not be an ancestor of `origin/<default>`. This replaces the test for the landing's last head commit, which misses a base PR that gained a commit later. A landing whose merge commit the branch already holds is left out, because the branch was restacked after it.

A PR whose base is another open PR is never marked, even though it still holds commits of a landing. Each marked PR is then independent, so a conflict or a wait stops that PR only.

### Find the old base with two rules

For a landing, both rules are applied and the result nearest the tip wins:

1. **Shared commit.** `git merge-base <last-head> <branch>`, when it is not an ancestor of `origin/<default>`. It covers a base that was never rebased.
2. **Same author line.** The commit nearest the tip in `origin/<default>..<branch>` whose author email, author date and subject equal those of a commit in `origin/<default>..<last-head>`. A rebase keeps all three, also when a commit's content changes.

One rule alone is not enough. When PR 2 was amended but never restacked, it still shares PR 1's commit with PR 3, so the first rule stops at PR 1's commit, below PR 2's old one. The second rule finds PR 2's old commit.

When the PR's base is the default branch, more than one landing can match. The result nearest the tip wins there too, because it lies above the commits of all lower landings.

Alternatives considered:

- **Matching patches with `git cherry`.** It found the right commit for 235, but it misses a commit whose content changed during the restack.
- **The host's force-push history.** GitHub gives it only through its GraphQL API. The GitLab address contains `merge_requests`, which the merge-blocking hook refuses, and loosening that hook is not worth it.
- **The local reflog (`git merge-base --fork-point`).** It is lost in another clone or after a pruned fetch.

### Trace every commit below the old base

Everything below the old base is dropped by the rebase, and range-diff does not see it. So each commit in `origin/<default>..<old-base>` must be held by a landing's last head or have the same author line as a landing's commit. One commit that fails stops the PR, and the user is asked. A restack from a commit the user named always needs the word, because no rule checked it.

A base PR that merged so long ago that it is not in the list of 30 also ends in this stop.

### Change the base, then push

At the push, the PR then targets the default branch and does not conflict with it, so the push should start one run. A lease failure after the base change puts the base back with the same call. If that also fails, the command reports it, and the next run still marks the PR through the shared commit.

Closing and reopening the PR would also start a run, but it adds noise to the PR and a second run where the first one worked.

### One shared section, two files

A command is a single file, so the rules go in a new `## Old base` section, copied word for word in `land.md` and `update-pr.md`. `check_toolkit.py` compares the two copies, as it does for the PR body sections. The section comes after `## Steps`, so the existing test that reads the text between `## Host` and `## Steps` still works.

In `update-pr.md`, `<old-base>` means the commit only, and the branch becomes `<old-base-branch>`.

## Risks / Trade-offs

- [A waiting PR shows extra changes or a conflict on its page] → The summary of `land` names each waiting PR and says this clears when its turn comes.
- [A commit of PR 2 was reworded or its author date reset before the merge] → The rule stops at an earlier commit. Replaying the rest normally gives a conflict or a dropped pair, which needs the word. A commit whose content and subject both changed could still be replayed, so the summary lists the commits each restack kept.
- [Two commits have the same author, second and subject] → The rule could pick the later one. This needs an identical subject in both PRs, and the summary shows the kept commits.
- [A project's CI also runs on a base change] → It then runs twice per restack. This repo's workflows do not.
- [The conflict is not the cause of the missing runs] → The first real landing shows it. See the follow-up in tasks.md.

## Migration Plan

Merge the change, then the user reinstalls the two commands. A stack that is half landed needs no step, because the rules read only git and the host. To roll back, reinstall the earlier version. It would retarget a waiting PR without a rebase, so finish a waiting stack first.
