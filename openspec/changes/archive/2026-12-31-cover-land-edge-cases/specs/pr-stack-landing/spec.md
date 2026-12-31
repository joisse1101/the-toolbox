# Spec Delta

## MODIFIED Requirements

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
