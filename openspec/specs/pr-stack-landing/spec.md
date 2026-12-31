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
The command SHALL run `git fetch`, list the user's open PRs, and build each chain of PR bases. A PR needs an update when its base PR has merged into the default branch on the host, also when the host already changed the PR's base to the default branch. A PR whose base PR is still open SHALL NOT be marked for an update.

#### Scenario: Dirty worktree
- **WHEN** `git status --short` shows an uncommitted change
- **THEN** the command SHALL go on and leave that change as it is

#### Scenario: Three-PR stack, first merged
- **WHEN** PR 1 (base `main`) has merged, PR 2 is based on PR 1's branch and PR 3 is based on PR 2's branch
- **THEN** the command SHALL plan an update of PR 2 only and list PR 3 as waiting for PR 2 to merge

#### Scenario: Host already changed the base
- **WHEN** the host deleted PR 1's branch after the merge and changed the base of PR 2 to `main`, and PR 2's branch still holds PR 1's commits
- **THEN** the command SHALL plan an update of PR 2

#### Scenario: Nothing merged
- **WHEN** no open PR has a merged base PR
- **THEN** the command SHALL say so, change nothing and make no push, so a timer can run it often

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
The change's tests SHALL cover the command text, and tests SHALL run real `git` against a temporary bare remote to show that the check classifies an unchanged update and an edited one correctly, and that the old-base rules find the right commit. No test SHALL publish to a real host.

#### Scenario: Integration test uses a temporary remote
- **WHEN** the update test runs
- **THEN** it SHALL create its bare remote in the test runner's temporary folder and touch no real remote

#### Scenario: Three-PR stack landed in two runs
- **WHEN** the test squash-merges PR 1, updates PR 2 only, squash-merges PR 2 and then updates PR 3
- **THEN** the difference between the default branch and PR 3's branch SHALL hold only PR 3's own changes

#### Scenario: Stack that holds merges of the default branch
- **WHEN** the default branch was merged into the branches of the test's stack, with a conflict solved in the merge commit, before PR 1 is squash-merged
- **THEN** the update of PR 2 SHALL be clean and unchanged

### Requirement: Land restacks only the PR directly above a merged one
For each PR whose base PR has merged, the command SHALL merge `origin/<default>` into the PR's branch, with the PR's old base as the common starting point, so that the squashed copy of the merged PR causes no conflict. It SHALL NOT update, push or change the base of a PR whose base PR is still open.

#### Scenario: Later PR is left alone
- **WHEN** PR 2 was updated from `origin/main` and PR 3 is based on PR 2's branch
- **THEN** PR 3's branch, remote head and base SHALL stay as they were

#### Scenario: Later PR takes its turn
- **WHEN** PR 2 then merges and the command runs again
- **THEN** PR 3 SHALL differ from `origin/main` only by its own changes

#### Scenario: Two PRs on the same merged base
- **WHEN** PR 2 and PR 3 are both based on the branch of merged PR 1
- **THEN** both SHALL be updated, and a conflict in one SHALL NOT stop the other

#### Scenario: Rebase conflict
- **WHEN** the merge has a conflict
- **THEN** the command SHALL leave that branch as it was, publish nothing for it, and report the conflicting files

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
When the command finds no old base, or a commit below the old base cannot be traced to a merged PR, it SHALL change nothing for that PR, list the branch's commits and ask the user for the last commit that belongs to the merged PR. An update from a commit the user named SHALL need the confirmation word, even when the PR's own changes are unchanged.

#### Scenario: No old base found
- **WHEN** no commit of PR 3's branch can be traced to merged PR 2
- **THEN** the command SHALL NOT update, push or change the base of PR 3, and SHALL ask the user

#### Scenario: Untraced commit below the old base
- **WHEN** a commit below the found old base belongs to no merged PR
- **THEN** the command SHALL name that commit and stop for that PR, so that no work is dropped in silence

### Requirement: The request's own changes decide whether an update needs the word
After each update the command SHALL compare the request's own changes, meaning the lines it adds and removes per file, before and after the update. It SHALL treat the update as unchanged only when both are equal and not empty. Merge commits in the branch SHALL NOT count as a change.

#### Scenario: Branch holds a merge of the default branch
- **WHEN** `feat/b` holds a commit that merged `main` into it and the update keeps every line of its own changes
- **THEN** the command SHALL classify the update as unchanged

#### Scenario: Only the surroundings moved
- **WHEN** the default branch changed other lines of a file that the request also changes, and the merge is clean
- **THEN** the command SHALL classify the update as unchanged

#### Scenario: Own change differs
- **WHEN** a line that the request adds or removes differs after the update
- **THEN** the command SHALL classify the update as changed

#### Scenario: Nothing left to compare
- **WHEN** the request has no own change before or after the update
- **THEN** the command SHALL classify the update as changed

### Requirement: An unchanged update is published without the word
When the check shows an unchanged update, the command SHALL change the request's base to the default branch and then push the branch with a plain `git push`, without a confirmation word. When it shows a changed update, the command SHALL change neither the base nor the remote branch, show the difference and name a confirmation word, and SHALL publish only after the user types it.

#### Scenario: Push without a word
- **WHEN** the update of `feat/b` is unchanged
- **THEN** the command SHALL change the base of its request to `main` and then push `feat/b` without asking

#### Scenario: Base change fails
- **WHEN** the call that changes the base fails
- **THEN** the command SHALL NOT push and SHALL report the failure

#### Scenario: Remote moved
- **WHEN** somebody pushed to the branch after the command read it
- **THEN** the push SHALL be refused, and the command SHALL put the request's base back, report it and stop for that request

#### Scenario: Changed update waits
- **WHEN** the check shows a changed update for `feat/c`
- **THEN** the command SHALL publish nothing for `feat/c`, show the difference and wait for the confirmation word

### Requirement: Land never rewrites a remote branch
The command SHALL only add commits to a remote branch. Its hook SHALL block every force form of `git push`, with or without a lease, and every push that deletes a branch. The hook SHALL judge only the `git push` call itself, not another command on the same line.

#### Scenario: Branches above stay valid
- **WHEN** the command has updated and pushed `feat/b`
- **THEN** the old remote head of `feat/b` SHALL be an ancestor of the new one

#### Scenario: Lease push attempted
- **WHEN** `git push --force-with-lease=feat/b:abc123 origin feat/b` is attempted after the command was started
- **THEN** the hook SHALL block it

#### Scenario: Option of another command
- **WHEN** a plain `git push` and `glab mr list -F json` are run on one command line
- **THEN** the hook SHALL let it through

### Requirement: An update needs no checkout
The command SHALL build the update without switching a branch and without changing a file of the working tree. After a push it SHALL move the local branch forward only when that branch was at the old remote head and is not checked out anywhere.

#### Scenario: Uncommitted edit
- **WHEN** the working tree holds an uncommitted edit
- **THEN** the command SHALL update the marked requests and leave the edit as it is

#### Scenario: Branch checked out in another worktree
- **WHEN** the updated branch is checked out in another worktree
- **THEN** the command SHALL leave that worktree alone and name `git pull --ff-only` for it

#### Scenario: Unpublished local commits
- **WHEN** the local branch holds a commit that its remote branch lacks
- **THEN** the command SHALL change nothing for that request and say so

### Requirement: Land reads complete request lists
The command SHALL ask the host for up to 100 requests in each list, and SHALL say when a list came back full, because a request beyond it could be missing.

#### Scenario: More than one default page
- **WHEN** the user has 35 open requests
- **THEN** the command SHALL consider all 35
