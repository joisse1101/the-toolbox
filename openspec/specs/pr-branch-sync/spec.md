# pr-branch-sync Specification

## Purpose

Brings a branch up to date with the default branch and tests it again before a PR command shows its PR, so no PR opens or refreshes out of sync and the user never asks for the routine rebase by hand.

## Requirements

### Requirement: PR commands check whether the default branch moved
`/jois-git:write-pr` and `/jois-git:update-pr` SHALL fetch and check whether the remote default branch has commits that the branch lacks, once per run, after any archive of pending work and before they present a PR. `update-pr` SHALL check only a PR whose base is the default branch. When nothing is missing, the branch SHALL stay as it is.

#### Scenario: Default branch did not move
- **WHEN** the branch already contains the tip of `origin/main`
- **THEN** nothing is rebased, and the presentation says that the branch is up to date with `main`

#### Scenario: Archive runs first
- **WHEN** the user answers "Archive first" and `origin/main` has moved
- **THEN** the archive commit is made first, and the rebase moves it with the other commits

#### Scenario: PR based on another branch
- **WHEN** `update-pr` runs on a PR whose base branch has an open PR
- **THEN** it does not check the default branch for this PR

### Requirement: A branch that is behind is rebased without asking
When the default branch moved, the command SHALL rebase the current branch onto the remote default branch in the local repository, without a question or a confirmation word. It SHALL push nothing. The presentation SHALL name the number of new commits on the default branch, the old tip and the new tip.

#### Scenario: Branch is behind
- **WHEN** `origin/main` has two commits that the never pushed `feat/a` lacks
- **THEN** `feat/a` is rebased onto `origin/main`, the remote is unchanged, and the presentation names the two commits and both tips

#### Scenario: Work was already merged
- **WHEN** the rebase leaves no commit on the branch, because the default branch already holds each change
- **THEN** the command says so and presents no PR

### Requirement: Merged commits are not replayed
When the branch holds the last head commit of a merged PR whose target was the default branch, the rebase SHALL move only the commits above that commit.

#### Scenario: Lower branch was squash-merged
- **WHEN** `feat/b` was built on `feat/a`, whose PR was squash-merged into `main`
- **THEN** after the rebase `feat/b` holds only its own commits on top of `origin/main`

### Requirement: A conflict undoes the rebase and stops the command
When the rebase conflicts, the command SHALL undo it, leave the branch at its old tip, name the conflicting files and the commit that conflicted, present no PR and end. It SHALL NOT resolve a conflict by itself.

#### Scenario: Conflict
- **WHEN** a commit of `feat/a` and a new commit of `main` change the same line of `app.txt`
- **THEN** `feat/a` is at its old tip, the command names `app.txt` and that commit, and no confirmation word is named

### Requirement: Uncommitted changes stop a needed rebase
When the default branch moved and a tracked file has uncommitted changes, the command SHALL stop before the rebase and name the files. It SHALL NOT stash, commit or discard them. When the default branch did not move, uncommitted changes SHALL only be reported.

#### Scenario: Tracked file edited
- **WHEN** `origin/main` moved and `app.txt` has an uncommitted edit
- **THEN** the command names `app.txt`, rebases nothing and the edit is still there

#### Scenario: Nothing to rebase
- **WHEN** the branch is up to date and `app.txt` has an uncommitted edit
- **THEN** the command goes on and says that the edit is not in any PR

### Requirement: Some branches are left alone with a warning
The command SHALL NOT rebase the default branch itself, a branch that holds a merge commit, or a branch whose tip another local branch or an open PR is built on. `write-pr` SHALL also leave a branch that is on the remote without a PR. In each case it SHALL say that the default branch has moved and why the branch was left, and SHALL go on.

#### Scenario: Branch was pushed without a PR
- **WHEN** `write-pr` runs on `feat/a`, which is on the remote and has no PR, and `origin/main` moved
- **THEN** `feat/a` is not rebased, and the presentation holds the warning

#### Scenario: Another branch is on top
- **WHEN** the local branch `feat/b` contains the tip of `feat/a` and has commits of its own
- **THEN** `feat/a` is not rebased, and the warning names `feat/b` and `/jois-git:write-pr stack`

#### Scenario: Open PR on top
- **WHEN** `update-pr` runs on `feat/a` and an open PR has `feat/a` as its base
- **THEN** `feat/a` is not rebased, and the warning names that PR

#### Scenario: Branch at the same commit
- **WHEN** another local branch points at the same commit as `feat/a` and has none of its own
- **THEN** it does not stop the rebase of `feat/a`

### Requirement: Tests run again after a rebase
After a rebase, the command SHALL run the documented test commands for the directories the branch changes, without asking, whatever results were recorded before. A result from before the rebase SHALL NOT be shown as a result of the rebased branch. A branch that needs no tests SHALL get no run.

#### Scenario: Earlier run in the conversation
- **WHEN** `npm test` passed in the conversation and the branch was then rebased
- **THEN** `npm test` runs again, and the PR body holds the result of the new run

#### Scenario: Documentation only
- **WHEN** a rebased branch changes only documentation
- **THEN** no test runs

#### Scenario: Dependencies changed on the default branch
- **WHEN** the new commits of the default branch change the lock file of a tested directory
- **THEN** the project's dependencies are installed again inside the project folder before the tests run

### Requirement: A failed run stops before the confirmation word
When a test run of the command fails, the command SHALL show the failing output, present no PR, name no confirmation word and end. It SHALL change no code. When it rebased the branch, it SHALL name the old tip and the command that puts the branch back. The user MAY tell it to go on, and the presentation SHALL then name the failure.

#### Scenario: Tests fail after the rebase
- **WHEN** the tests fail on the rebased `feat/a`
- **THEN** the output is shown, nothing is pushed, no word is named and the message gives the old tip

#### Scenario: User goes on
- **WHEN** the user answers that the failure is known and to go on
- **THEN** the PR is presented with the failure as a warning and with no passing bullet for that command

### Requirement: Update-pr recognises its own rebase
When the PR's remote branch holds commits the local branch lacks, `update-pr` SHALL go on only when the local branch once stood at that remote tip and every remote commit has a counterpart on the local branch. Otherwise it SHALL stop as before, because someone else's commits would be lost.

#### Scenario: Word was not given the first time
- **WHEN** an earlier run rebased `feat/a`, the user never typed the word, and `update-pr` runs again
- **THEN** it goes on, and presents the force-push of the rebased branch

#### Scenario: Someone else pushed
- **WHEN** the remote branch holds a commit that the local branch never held
- **THEN** the command stops, names the commit and pushes nothing

### Requirement: A rebased open PR is pushed only after the word
`update-pr` SHALL list the force-push of the rebased branch in its presentation, with the comparison of the old and new commits. After the word it SHALL push with `--force-with-lease` and the remote tip it noted. When the push is refused, it SHALL report that and SHALL NOT edit the PR.

#### Scenario: Word typed
- **WHEN** the user types the word after a rebase
- **THEN** the branch is pushed with `--force-with-lease` and the noted remote tip, and the body is then refreshed

#### Scenario: Remote moved while waiting
- **WHEN** someone pushed to the branch between the presentation and the word
- **THEN** the push is refused, the remote keeps their commit and the PR is not edited
