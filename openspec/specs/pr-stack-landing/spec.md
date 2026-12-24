# pr-stack-landing Specification

## Purpose
Brings a stack of squash-merged pull requests up to date after a merge: it restacks every PR above the merged one, checks each restack for changes, tidies local branches and slices, and can run on a timer.

## Requirements

### Requirement: Land is a user-started command that never merges
The toolkit SHALL include a command `jois-git:land`, the single file `toolkit/commands/jois-git/land.md`, that works on GitHub and GitLab with the same host detection as the other PR commands. It SHALL declare `disable-model-invocation: true` and carry the same merge-blocking hook as `write-pr` and `update-pr`. It SHALL NOT merge, enable auto-merge or use `--force`.

#### Scenario: Not started by Claude
- **WHEN** a session starts with the command installed
- **THEN** its description SHALL NOT be loaded into the session context and Claude SHALL NOT start it on its own

#### Scenario: Merge attempted
- **WHEN** a merge command for PR 7 is attempted in a session where `/jois-git:land` has been invoked
- **THEN** the hook SHALL block it and the PR SHALL stay open

#### Scenario: GitLab host
- **WHEN** the `origin` remote is a GitLab host
- **THEN** the command SHALL use `glab mr` calls, call the item a merge request and number it `!<n>`

### Requirement: Land finds the stacks that need a restack
The command SHALL run `git fetch`, refuse to start on a dirty worktree, list the user's open PRs, and build each chain of PR bases. A PR needs a restack when its base PR has merged into the default branch on the host, also when the host already changed the PR's base to the default branch. A PR whose base PR is still open SHALL NOT be marked for restack.

#### Scenario: Dirty worktree
- **WHEN** `git status --short` shows an uncommitted change
- **THEN** the command SHALL change nothing and tell the user to commit or stash first

#### Scenario: Three-PR stack, first merged
- **WHEN** PR 1 (base `main`) has merged, PR 2 is based on PR 1's branch and PR 3 is based on PR 2's branch
- **THEN** the command SHALL plan a restack of PR 2 only and list PR 3 as waiting for PR 2 to merge

#### Scenario: Host already changed the base
- **WHEN** the host deleted PR 1's branch after the merge and changed the base of PR 2 to `main`, and PR 2's branch still holds PR 1's commits
- **THEN** the command SHALL plan a restack of PR 2

#### Scenario: Nothing merged
- **WHEN** no open PR has a merged base PR
- **THEN** the command SHALL say so, change nothing and make no push, so a timer can run it often

### Requirement: A range-diff check decides whether a restack needs the word
After each rebase the command SHALL compare the PR's commits before and after with `git range-diff`. It SHALL treat the restack as unchanged only when every commit pair shows `=`. A pair shown as `!`, `<` or `>` SHALL count as changed.

#### Scenario: Unchanged restack
- **WHEN** every commit pair of the range-diff shows `=`
- **THEN** the command SHALL classify the restack as unchanged

#### Scenario: Edited restack
- **WHEN** a commit pair shows `!`, or a commit appears on only one side
- **THEN** the command SHALL classify the restack as changed

### Requirement: An unchanged restack is published without the word
When the check shows an unchanged restack, the command SHALL change the PR's base to the default branch and then push with `--force-with-lease=<branch>:<old-head>`, without asking for a confirmation word. When it shows a changed restack, the command SHALL stop before the base change and the push, show the range-diff and name a confirmation word, and SHALL publish only after the user types it.

#### Scenario: Push without a word
- **WHEN** the restack of `feat/b` is unchanged and its remote head is still the old head
- **THEN** the command SHALL change the base of its PR to `main` and then push `feat/b` with the lease on the old head

#### Scenario: Base change fails
- **WHEN** the call that changes the base fails
- **THEN** the command SHALL NOT push, SHALL put the local branch back and SHALL report the failure

#### Scenario: Remote moved
- **WHEN** the remote head of the branch is no longer the old head
- **THEN** the lease SHALL make the push fail and the command SHALL put the PR's base and the local branch back, report it and stop for that branch

#### Scenario: Changed restack waits
- **WHEN** the range-diff shows a changed pair for `feat/c`
- **THEN** the command SHALL publish nothing for `feat/c`, show the range-diff and wait for the confirmation word

#### Scenario: Branch above a waiting branch
- **WHEN** a lower PR waits for the word and a PR above it is based on it
- **THEN** the command SHALL NOT publish the PR above it before the lower one

### Requirement: Land tidies local branches after a restack
After the restack the command SHALL move local `<default>` to `origin/<default>` only when that is a fast-forward (`--ff-only`, or `git branch -f` when `<default>` is not checked out and is an ancestor). It SHALL delete a local branch whose PR has merged only when the branch tip equals the PR's last head commit on the host, and then with `git branch -D`, since a squash-merged branch is never an ancestor of `<default>`. It SHALL NOT delete a remote branch.

#### Scenario: Diverged default branch
- **WHEN** local `main` has a commit that `origin/main` lacks
- **THEN** the command SHALL leave local `main` as it is and say so

#### Scenario: Unpublished work on a merged branch
- **WHEN** the local tip of a merged PR's branch differs from the PR's last head commit
- **THEN** the command SHALL keep the branch and say why

#### Scenario: Branch deleted
- **WHEN** the local tip equals the PR's last head commit on the host
- **THEN** the command SHALL delete the local branch only

### Requirement: Land can be watched with a timer
The command SHALL be safe to run repeatedly: a run with nothing merged SHALL cost only reads, and a run that stopped for a word SHALL stop again at the same point until the user answers. The user SHALL start the watcher by typing `/loop <interval> /jois-git:land`.

#### Scenario: Repeated run with nothing to do
- **WHEN** the command runs twice in a row and nothing merged between
- **THEN** both runs SHALL change nothing

#### Scenario: Pending word survives the next run
- **WHEN** a changed restack waited for the word and the next timed run starts
- **THEN** the run SHALL present the same stop again and publish nothing

### Requirement: Land is tested without a real host
The change's tests SHALL cover the command text, and tests SHALL run real `git` against a temporary bare remote to show that the range-diff check classifies an unchanged restack as all `=` and an edited one as changed, and that the old-base rules find the right commit. No test SHALL publish to a real host.

#### Scenario: Integration test uses a temporary remote
- **WHEN** the range-diff test runs
- **THEN** it SHALL create its bare remote in the test runner's temporary folder and touch no real remote

#### Scenario: Three-PR stack landed in two runs
- **WHEN** the test squash-merges PR 1, restacks PR 2 only, squash-merges PR 2 and then restacks PR 3
- **THEN** PR 3's branch SHALL hold only its own commits on top of the default branch

### Requirement: Land restacks only the PR directly above a merged one
For each PR whose base PR has merged, the command SHALL run `git rebase --onto origin/<default> <old-base> <branch>`. It SHALL NOT rebase, push or change the base of a PR whose base PR is still open.

#### Scenario: Later PR is left alone
- **WHEN** PR 2 was rebased onto `origin/main` and PR 3 is based on PR 2's branch
- **THEN** PR 3's branch, remote head and base SHALL stay as they were

#### Scenario: Later PR takes its turn
- **WHEN** PR 2 then merges and the command runs again
- **THEN** PR 3 SHALL be rebased onto `origin/main` with only its own commits

#### Scenario: Two PRs on the same merged base
- **WHEN** PR 2 and PR 3 are both based on the branch of merged PR 1
- **THEN** both SHALL be restacked, and a conflict in one SHALL NOT stop the other

#### Scenario: Rebase conflict
- **WHEN** a rebase stops on a conflict
- **THEN** the command SHALL abort the rebase, leave that branch as it was, publish nothing for it, and report the conflict

### Requirement: The old base is found even when the merged PR was rebased
The command SHALL take as old base the last commit of the PR's branch that belongs to the merged PR. It SHALL find that commit also when the merged PR's commits were rebased, edited or added to after the upper PR was built on them.

#### Scenario: Merged PR was never rebased
- **WHEN** PR 2's branch holds commits of merged PR 1 with their original commit ids
- **THEN** the old base SHALL be the last commit the two branches share

#### Scenario: Merged PR was restacked earlier
- **WHEN** PR 2 was restacked and merged, and PR 3 still holds PR 2's commits from before that restack
- **THEN** the old base SHALL be the last of those commits in PR 3's branch

#### Scenario: Merged PR gained a commit
- **WHEN** PR 2 got a review fix after its restack and PR 3 lacks that commit
- **THEN** the old base SHALL still be the last commit of PR 2 that PR 3 holds

#### Scenario: Branch was already restacked
- **WHEN** the PR's branch already holds the merge commit of its base PR
- **THEN** the command SHALL NOT rebase or push it, and SHALL only change its base when that is still the merged branch

### Requirement: An uncertain old base stops the restack
When the command finds no old base, or a commit below the old base cannot be traced to a merged PR, it SHALL change nothing for that PR, list the branch's commits and ask the user for the last commit that belongs to the merged PR. A restack from a commit the user named SHALL need the confirmation word, even when the range-diff is unchanged.

#### Scenario: No old base found
- **WHEN** no commit of PR 3's branch can be traced to merged PR 2
- **THEN** the command SHALL NOT rebase, push or change the base of PR 3, and SHALL ask the user

#### Scenario: Untraced commit below the old base
- **WHEN** a commit below the found old base belongs to no merged PR
- **THEN** the command SHALL name that commit and stop for that PR, so that no work is dropped in silence
