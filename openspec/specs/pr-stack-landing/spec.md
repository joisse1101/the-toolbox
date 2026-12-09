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
The command SHALL run `git fetch`, refuse to start on a dirty worktree, list the user's open PRs, and build each chain of PR bases. A PR needs a restack when the PR its base branch belongs to has merged on the host and its base is not the default branch.

#### Scenario: Dirty worktree
- **WHEN** `git status --short` shows an uncommitted change
- **THEN** the command SHALL change nothing and tell the user to commit or stash first

#### Scenario: Three-PR stack, first merged
- **WHEN** PR 1 (base `main`) has merged, PR 2 is based on PR 1's branch and PR 3 is based on PR 2's branch
- **THEN** the command SHALL plan a restack of PR 2 and then PR 3, in that order

#### Scenario: Nothing merged
- **WHEN** no open PR has a merged base PR
- **THEN** the command SHALL say so, change nothing and make no push, so a timer can run it often

### Requirement: Land restacks in base-to-top order
For each PR whose base PR has merged, from the lowest to the highest, the command SHALL run `git rebase --onto origin/<default> <old-base> <branch>`. A PR above it SHALL be rebased onto the already rebased branch below it, from that branch's old head.

#### Scenario: Later PR follows the rebased branch
- **WHEN** PR 2 was rebased onto `origin/main` and PR 3 is based on PR 2's branch
- **THEN** PR 3 SHALL be rebased with PR 2's old head as the old base and its new head as the new base

#### Scenario: Rebase conflict
- **WHEN** a rebase stops on a conflict
- **THEN** the command SHALL abort the rebase, leave that branch as it was, publish nothing for it or any PR above it, and report the conflict

### Requirement: A range-diff check decides whether a restack needs the word
After each rebase the command SHALL compare the PR's commits before and after with `git range-diff`. It SHALL treat the restack as unchanged only when every commit pair shows `=`. A pair shown as `!`, `<` or `>` SHALL count as changed.

#### Scenario: Unchanged restack
- **WHEN** every commit pair of the range-diff shows `=`
- **THEN** the command SHALL classify the restack as unchanged

#### Scenario: Edited restack
- **WHEN** a commit pair shows `!`, or a commit appears on only one side
- **THEN** the command SHALL classify the restack as changed

### Requirement: An unchanged restack is published without the word
When the check shows an unchanged restack, the command SHALL push with `--force-with-lease=<branch>:<old-head>` and then retarget the PR to the default branch, without asking for a confirmation word. When it shows a changed restack, the command SHALL stop before pushing that branch, show the range-diff and name a confirmation word, and SHALL push only after the user types it.

#### Scenario: Push without a word
- **WHEN** the restack of `feat/b` is unchanged and its remote head is still the old head
- **THEN** the command SHALL push `feat/b` with the lease on the old head and retarget its PR to `main`

#### Scenario: Remote moved
- **WHEN** the remote head of the branch is no longer the old head
- **THEN** the lease SHALL make the push fail and the command SHALL report it and stop for that branch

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

### Requirement: Land starts archive cleanup for merged slices
For each slice whose `ARCHIVED.md` is on `origin/<default>` while its working files remain, the command SHALL start `/jois-code:archive cleanup <backlog>/<slice>` through the Skill tool. Archive SHALL still ask "Delete them" or "Keep them".

#### Scenario: Merged slice with files left
- **WHEN** `ARCHIVED.md` of `habits/streaks` is on `origin/main` and `tasks.md` of the slice still exists locally
- **THEN** the command SHALL start the cleanup mode for `habits/streaks` and SHALL NOT delete any file itself

#### Scenario: Slice already reduced
- **WHEN** the slice folder holds only `ARCHIVED.md` and `source.json`
- **THEN** the command SHALL NOT start the cleanup mode for it

### Requirement: Land can be watched with a timer
The command SHALL be safe to run repeatedly: a run with nothing merged SHALL cost only reads, and a run that stopped for a word SHALL stop again at the same point until the user answers. The user SHALL start the watcher by typing `/loop <interval> /jois-git:land`.

#### Scenario: Repeated run with nothing to do
- **WHEN** the command runs twice in a row and nothing merged between
- **THEN** both runs SHALL change nothing

#### Scenario: Pending word survives the next run
- **WHEN** a changed restack waited for the word and the next timed run starts
- **THEN** the run SHALL present the same stop again and publish nothing

### Requirement: Land is tested without a real host
The change's tests SHALL cover the command text, and one test SHALL run real `git` against a temporary bare remote to show the range-diff check classifies an unchanged restack as all `=` and an edited one as changed. No test SHALL publish to a real host.

#### Scenario: Integration test uses a temporary remote
- **WHEN** the range-diff test runs
- **THEN** it SHALL create its bare remote in the test runner's temporary folder and touch no real remote
