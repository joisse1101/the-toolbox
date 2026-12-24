# Spec Delta

## MODIFIED Requirements

### Requirement: Restack after the base PR merged
When the PR's base is a branch other than the default branch, the PR under it has merged and the base
branch still exists, the update command SHALL offer to restack: rebase the branch onto the remote
default branch from the old base with `git rebase --onto`, retarget the PR to the default branch with
`gh pr edit --base` or `glab mr update --target-branch`, and then push with `--force-with-lease`.

#### Scenario: Stacked PR after its base merged
- **WHEN** PR 32 is based on `feat/a`, PR 31 from `feat/a` has merged and `feat/a` still exists
- **THEN** the command SHALL propose rebasing `feat/b` onto `origin/main` from the old base, retargeting PR 32 to `main` and then a `--force-with-lease` push

#### Scenario: Base still open
- **WHEN** the PR's base branch has an open PR
- **THEN** the command SHALL NOT restack

#### Scenario: Rebase conflict
- **WHEN** the rebase stops on a conflict
- **THEN** the command SHALL abort the rebase, leave the branch unchanged and report the conflict

#### Scenario: Base branch deleted
- **WHEN** the PR is closed because its base branch was deleted
- **THEN** the command SHALL change nothing and tell the user to use `/jois-git:write-pr`

#### Scenario: Push fails after the retarget
- **WHEN** PR 32 was retargeted to `main` and the push then fails
- **THEN** the command SHALL retarget PR 32 back to `feat/a`, put the local branch back and report the failure

### Requirement: Update-pr points to land for a stack
The `update-pr` command SHALL keep its restack of the single current branch, and SHALL say, where it offers a restack, that `/jois-git:land` restacks a stack, one PR after each merge. Its front matter SHALL NOT declare `disable-model-invocation: true`, as the PR update command requirement says.

#### Scenario: Flag removed
- **WHEN** the front matter of `update-pr.md` is read
- **THEN** it SHALL NOT carry `disable-model-invocation: true`

#### Scenario: Pointer shown on a restack
- **WHEN** `update-pr` finds that the current PR needs a restack
- **THEN** its presentation SHALL mention `/jois-git:land` for the PRs above it

## ADDED Requirements

### Requirement: A failed update restack leaves the branch as it was
On a rebase conflict the update command SHALL abort the rebase, leave the branch as it was and report the conflict. It SHALL NOT delete the old base branch.

#### Scenario: Conflict during the rebase
- **WHEN** the rebase of `feat/b` stops on a conflict
- **THEN** `feat/b` SHALL be at the commit it had before, and nothing SHALL be retargeted or pushed

#### Scenario: Old base branch is kept
- **WHEN** a restack from `feat/a` succeeds
- **THEN** `feat/a` SHALL still exist on the remote

### Requirement: A PR closed by its deleted base is not reopened
If the host already closed the PR because its base branch was deleted, the update command SHALL say that the PR cannot be reopened and tell the user to use `/jois-git:write-pr`.

#### Scenario: Host closed the PR
- **WHEN** the current branch's PR was closed when its base branch was deleted
- **THEN** the command SHALL say that it cannot be reopened, change nothing and name `/jois-git:write-pr`

### Requirement: Update-pr finds the old base by the rules of land
The update command SHALL find the old base by the same rules as `/jois-git:land`, and SHALL stop and ask when they give no certain answer. The two commands SHALL carry identical text for these rules, and `toolkit/check_toolkit.py` SHALL fail when the texts differ. When a restack is offered, the PR's commits and size SHALL be counted from the old base.

#### Scenario: Base PR was restacked before it merged
- **WHEN** the current branch holds its base PR's commits from before that PR was restacked and merged
- **THEN** the presentation SHALL list only the current PR's own commits and name the old base it will use

#### Scenario: No old base found
- **WHEN** the rules find no old base
- **THEN** the command SHALL offer no restack, change nothing and ask the user for the last commit of the merged PR

#### Scenario: Copies differ
- **WHEN** the old-base rules in `update-pr.md` and `land.md` differ
- **THEN** `python toolkit/check_toolkit.py` SHALL report it and fail
