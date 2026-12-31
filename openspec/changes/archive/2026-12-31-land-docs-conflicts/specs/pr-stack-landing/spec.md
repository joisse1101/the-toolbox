# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
