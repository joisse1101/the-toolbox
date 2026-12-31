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
The command SHALL be safe to run repeatedly: a run with nothing merged SHALL cost only reads, and a run that stopped for a word SHALL stop again at the same point until the user answers. The user MAY still run it on a timer by typing `/loop <interval> /jois-git:land once`.

#### Scenario: Repeated run with nothing to do
- **WHEN** the command runs twice in a row and nothing merged between
- **THEN** both runs SHALL change nothing

#### Scenario: Pending word survives the next run
- **WHEN** a changed update waited for the word and the next run starts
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

#### Scenario: Merged request without a merge of the default branch
- **WHEN** only PR 2 merged the default branch and solved a conflict with PR 1's lines, and PR 1 was squash-merged without such a merge commit
- **THEN** the test SHALL show that PR 2 stops and that no local or remote branch moves

#### Scenario: Docs check fails on a resolved page
- **WHEN** a docs conflict is resolved and the test project's docs check fails in the temporary worktree
- **THEN** the test SHALL show that nothing is pushed, no branch moves and the worktree is removed

#### Scenario: Default branch renamed a file the request edits
- **WHEN** the default branch renamed a file and the request edits it under its old name
- **THEN** the test SHALL show that the update does not count as unchanged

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
- **THEN** the command SHALL resolve it when it touches only docs pages, and otherwise leave the branch as it was, publish nothing for it and wait for the word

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
The command SHALL only add commits to a remote branch. Its hook SHALL block every force form of `git push`, with or without a lease, and every push that deletes a branch, also when git options stand before the word `push`. The hook SHALL judge only the `git push` call itself, not another command on the same line.

#### Scenario: Branches above stay valid
- **WHEN** the command has updated and pushed `feat/b`
- **THEN** the old remote head of `feat/b` SHALL be an ancestor of the new one

#### Scenario: Lease push attempted
- **WHEN** `git push --force-with-lease=feat/b:abc123 origin feat/b` is attempted after the command was started
- **THEN** the hook SHALL block it

#### Scenario: Force push from another folder
- **WHEN** `git -C sub push --force` or `git -C "my folder" -c a.b=c push origin :feat/b` is attempted after the command was started
- **THEN** the hook SHALL block it

#### Scenario: Plain push from another folder
- **WHEN** `git -C sub push origin feat/b` is run after the command was started
- **THEN** the hook SHALL let it through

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

### Requirement: Land updates a standalone request that conflicts
The command SHALL mark an open request of the user for an update when its base is the default branch, it shares no commit with a merged request, and merging it into the default branch would conflict. It SHALL update it by the same steps as a stacked request, with the newest default-branch commit the branch holds as its starting point.

#### Scenario: Conflict after another merge
- **WHEN** a merge changed a wiki page that standalone request 61 changes on the same lines
- **THEN** the command SHALL mark request 61 for an update

#### Scenario: No conflict
- **WHEN** a standalone request is behind the default branch and merges cleanly
- **THEN** the command SHALL leave it alone and push nothing

### Requirement: Docs pages are defined by their place
The command SHALL treat a conflicting file as a docs page only when it is a markdown file under a folder named `wiki` or `docs`, or the `README.md` or `CHANGELOG.md` at the repository root. Every other file SHALL count as code, also a markdown file that instructs a tool.

#### Scenario: Wiki page
- **WHEN** the conflicting file is `wiki/contributing/setup.md`
- **THEN** it SHALL count as a docs page

#### Scenario: Instructions for a tool
- **WHEN** the conflicting file is `CLAUDE.md` or `toolkit/commands/jois-git/land.md`
- **THEN** it SHALL count as code

### Requirement: Land resolves a conflict that touches only docs pages
When every conflicting file is a docs page, the command SHALL resolve the conflict so that the content of both sides stays, and SHALL run the project's docs check when its documents name one. It SHALL publish without the confirmation word only when the check passes and the request's own changes in every other file are unchanged.

#### Scenario: Both sides added an entry
- **WHEN** both sides added a different glossary entry at the same place and the docs check passes
- **THEN** the command SHALL keep both entries, push without asking and name the page and what it kept in the summary

#### Scenario: Branches solved the same docs conflict differently
- **WHEN** the merged request and this request each merged the default branch and solved a conflict in the same wiki page with different content
- **THEN** the command SHALL keep the content of both versions in that page and name the page in the summary

#### Scenario: Docs check fails
- **WHEN** the docs check fails on the resolved pages
- **THEN** the command SHALL publish nothing for that request, show the failure and wait for the confirmation word

#### Scenario: Sides contradict each other
- **WHEN** both sides changed the same sentence to say different things
- **THEN** the command SHALL publish nothing for that request, show both versions and ask which one holds

#### Scenario: Project has no docs check
- **WHEN** no document of the project names a docs check
- **THEN** the command SHALL publish the resolved request and say that no docs check ran

### Requirement: A conflict in code waits for the word
When a conflicting file is not a docs page, or a file was deleted or renamed on one side, the command SHALL publish nothing for that request. It SHALL show each conflict with a proposed fix and name a confirmation word, and SHALL publish the fix only after the user types it.

#### Scenario: Docs page and test file conflict
- **WHEN** a wiki page and a test file conflict in the same request
- **THEN** the command SHALL publish nothing for it and show both conflicts with a proposed fix

#### Scenario: Branches solved the same code conflict differently
- **WHEN** the merged request and this request each solved a conflict in the same code file with different content
- **THEN** the command SHALL publish nothing for it, show both versions with a proposed fix and wait for the word

#### Scenario: Other requests go on
- **WHEN** one request waits because of a code conflict
- **THEN** the command SHALL still update the other marked requests

### Requirement: Conflicts are resolved away from the user's files
The command SHALL resolve a conflict in a temporary worktree under the project's `.scratch/` folder and SHALL remove that worktree after each request, also when the request stops. It SHALL NOT change a file of the user's working tree or leave a branch checked out.

#### Scenario: Worktree removed
- **WHEN** a request was resolved, or stopped for the word
- **THEN** no temporary worktree of the command SHALL be left

#### Scenario: Scratch folder not ignored
- **WHEN** git does not ignore `.scratch/` in the project
- **THEN** the command SHALL resolve nothing, report the conflict and say to ignore `.scratch/`

### Requirement: Land waits for the next merge by itself
After its summary the command SHALL start one background wait on the user's open requests, unless none is open. When a watched request leaves the open list, the command SHALL run its steps again in the same session, say which request is ready to merge next and start the wait again. No Claude run SHALL happen while the list stays the same.

#### Scenario: User merges the next request
- **WHEN** the user merges request 52 while the watch runs
- **THEN** the command SHALL prepare request 56 without being started again and give its merge command

#### Scenario: Request closed without a merge
- **WHEN** a watched request is closed without a merge
- **THEN** the command SHALL run its steps, find nothing merged, say which request closed and wait again

#### Scenario: Request waits for the word
- **WHEN** a request waits for the confirmation word and another watched request merges
- **THEN** the command SHALL prepare what the merge unlocked and show the waiting request again, still unpublished

### Requirement: The watch always ends with a message
The watch SHALL end when no open request of the user is left, when the host could not be read for 30 polls in a row, or when the user says stop. The command SHALL say that the watch ended and why. When something else stopped the wait, the command SHALL say so and name `/jois-git:land` to start it again.

#### Scenario: Stack is empty
- **WHEN** the last open request was merged
- **THEN** the command SHALL do its tidy-up, say that nothing is left and start no wait

#### Scenario: Host out of reach
- **WHEN** 30 polls in a row fail
- **THEN** the wait SHALL end, and the command SHALL report the host's last error and start no new wait

#### Scenario: Wait stopped by the system
- **WHEN** Claude Code stops the wait because memory runs low
- **THEN** the command SHALL say that merges are no longer noticed and how to start the watch again

### Requirement: Only one watch runs in a session
The command SHALL NOT start a second wait while one of its waits is running in the session. A new run SHALL replace the old wait, so that the watched list is the current one.

#### Scenario: Started twice
- **WHEN** the user types `/jois-git:land` while its watch runs
- **THEN** the command SHALL stop the old wait and end with one new wait

### Requirement: Land can run once
With the argument `once` the command SHALL do one run and start no wait.

#### Scenario: Single run
- **WHEN** the user types `/jois-git:land once`
- **THEN** the command SHALL do its steps, print the summary and leave nothing running
