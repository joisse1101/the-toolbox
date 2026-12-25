# Spec Delta

## ADDED Requirements

### Requirement: A result file survives an unchanged rebase
When a slice's recorded commit is not on the branch, `write-pr`, `update-pr` and `/jois-code:run` SHALL look for its copy: the one commit of the branch with the same author email, author date and subject. They SHALL use the copy in place of the recorded commit only when the commits up to and including it are unchanged. The PR body SHALL name the recorded commit and say that the validation ran before the rebase.

#### Scenario: Validated, then rebased
- **WHEN** a slice was validated at a commit, archived, and the branch was then rebased with no commit changed
- **THEN** the PR body holds the claim counts and the recorded commit, and says that the validation ran before the rebase

#### Scenario: Amended with other code
- **WHEN** the recorded commit was amended with a code change, so its author date and subject are the same
- **THEN** the record is out of date and gives no bullet

#### Scenario: No copy or several
- **WHEN** no commit of the branch matches, or more than one does
- **THEN** the record is treated as not on this branch, as before

### Requirement: Missing tests are run without asking
When a group has no usable verification, or the command rebased the branch, the skill SHALL run the documented test command of each directory the group's diff changes, before it presents any PR and without asking. A command SHALL qualify only when a document states it and every path in it exists, with no flags added. It SHALL run on the checked-out branch tip including uncommitted changes, and SHALL become a `chat` bullet with only the outcome and counts its output shows.

#### Scenario: Group with no verification
- **WHEN** a group changes files under `web/`, no source records its verification, and `CLAUDE.md` states `cd web; npm test`
- **THEN** the skill SHALL run that command without a question and SHALL add a `chat` bullet with the outcome and counts shown

#### Scenario: Several groups
- **WHEN** two groups lack verification and each has a documented test command
- **THEN** the skill SHALL run both commands and ask nothing

#### Scenario: Result is still current
- **WHEN** the branch was not rebased and the conversation holds a passing run that covers the group, with no later edit
- **THEN** the skill SHALL use that run and SHALL NOT run the command again

#### Scenario: No documented command
- **WHEN** the diff changes a directory with no documented test command
- **THEN** the skill SHALL run nothing for it and SHALL fall back to asking what the user ran

### Requirement: A run without a pass gives no passing bullet
A failing run SHALL be handled as the `pr-branch-sync` spec says, and the skill SHALL NOT edit code to fix it. An unreadable or timed-out run SHALL be reported to the user and SHALL NOT block the PR. None of these SHALL yield a passing bullet.

#### Scenario: Tests fail
- **WHEN** a run fails
- **THEN** the skill SHALL show the failure, SHALL NOT edit code to fix it, SHALL NOT write a passing bullet, and SHALL present the PR only when the user says to go on

#### Scenario: Timed out
- **WHEN** a run is cut off by the shell timeout before it ends
- **THEN** the skill SHALL treat it as having no result and SHALL tell the user

#### Scenario: Long test suite
- **WHEN** a run lasts longer than the shell's longest timeout and goes on in the background
- **THEN** the skill SHALL wait for it to end and SHALL use its result, and SHALL present no PR before that

### Requirement: A conversation run counts only for what it covers
A command run in the conversation SHALL yield a bullet for a group only when it covers a directory the group's diff changes, and SHALL state only the outcome and counts the output shows. It SHALL NOT be used when a later edit in the conversation touched a file in the group's diff, when the branch was rebased after it, or when it failed; the skill SHALL name such a run to the user instead. A new session or a summarized history SHALL contribute nothing.

#### Scenario: Branch rebased after the run
- **WHEN** tests passed in the conversation and the command then rebased the branch
- **THEN** that earlier run SHALL NOT yield a bullet

### Requirement: A group left without verification is asked about once
When a group that needs tests still has no source after the documented tests ran, the skill SHALL ask the user once, covering every such group, what they ran and saw, before it presents any PR. It SHALL turn the answer into bullets and SHALL NOT add results the user did not give. When the user has none, it SHALL write that none were recorded.

#### Scenario: Two groups with no documented command
- **WHEN** no document states a test command for either of two groups that lack verification
- **THEN** the skill SHALL ask one question that names both groups

### Requirement: A group that needs no tests has no verification
A group that needs no tests SHALL NOT get a test run, SHALL NOT be asked what the user ran and saw, and SHALL NOT have an Author Verification subsection.

#### Scenario: Documentation group
- **WHEN** a group changes only documentation
- **THEN** no test runs for it, no question names it and its body has no Author Verification subsection

### Requirement: Update-pr pushes plainly except after a rebase
The update command SHALL use a plain `git push`, except that a restack or a rebased branch the user confirmed SHALL push with `--force-with-lease`. It SHALL NOT use `--force` and SHALL NOT rename the branch.

#### Scenario: Only new commits
- **WHEN** the branch gained a commit and was neither restacked nor rebased
- **THEN** the command SHALL push with a plain `git push`

#### Scenario: Rebased branch
- **WHEN** the branch was rebased and the user typed the word
- **THEN** the command SHALL push with `--force-with-lease`

### Requirement: Update-pr passes the body from a file
The update command SHALL pass the body from a file outside the repository, never inline in the shell command text: to `gh pr edit` with `--body-file`, or to `glab mr update` with `--description-file`.

#### Scenario: Body from a file
- **WHEN** the user confirmed a refreshed body on GitHub
- **THEN** the command SHALL run `gh pr edit` with `--body-file` and a path outside the repository

## MODIFIED Requirements

### Requirement: Author verification is recorded, not invented
The skill SHALL draft Author Verification from the matching OpenSpec `tasks.md` and from the conversation it runs in. It SHALL NOT state an observed result that no source records. A source is a `tasks.md` result, a test, build or lint command whose output is visible in the conversation, or the user's answer. A checked verification task with no recorded result SHALL yield a flagged bullet that names the check without a result. A task that is not verification SHALL NOT yield a bullet.

#### Scenario: Result recorded
- **WHEN** a verification task in `tasks.md` records an observed result
- **THEN** its bullet SHALL carry that result

#### Scenario: Checked task without a result
- **WHEN** a verification task is checked and records no result
- **THEN** its bullet SHALL name the check, SHALL NOT state an outcome, and SHALL be flagged

#### Scenario: Test run seen in the conversation
- **WHEN** the conversation shows `npm test` run in `web/` with its output and the group's diff changes files under `web/`
- **THEN** Author Verification SHALL hold a bullet with that command and the outcome and counts the output shows

#### Scenario: Run covers another directory
- **WHEN** the conversation shows tests run only in `api/` and the group's diff changes only files under `web/`
- **THEN** that run SHALL NOT yield a bullet for the group

#### Scenario: Edited after the run
- **WHEN** a file in the group's diff was edited in the conversation after the test run
- **THEN** the run SHALL NOT be used as the group's result and the skill SHALL tell the user it is out of date

#### Scenario: Failed run
- **WHEN** the latest run of a command in the conversation failed
- **THEN** the skill SHALL NOT report it as a pass and SHALL tell the user it failed

#### Scenario: Fresh or summarized conversation
- **WHEN** the command is run in a new session or the earlier history is summarized
- **THEN** the conversation SHALL contribute no bullet and the skill SHALL use `tasks.md`, the documented tests and the user

#### Scenario: Gaps across several groups
- **WHEN** two groups each lack recorded verification from every source and no document states a test command for either
- **THEN** the skill SHALL ask the user once for both and SHALL NOT ask per group

#### Scenario: No OpenSpec change
- **WHEN** the group's commits touch no OpenSpec change and the conversation holds no usable run
- **THEN** the skill SHALL run the documented tests, and SHALL ask the user what verification they ran only when no document states a command for the group

#### Scenario: Nothing to report
- **WHEN** the user says they ran no verification
- **THEN** Author Verification SHALL state that none was recorded and the manual box SHALL stay unticked

#### Scenario: Group needs no tests
- **WHEN** a group needs no tests and has no recorded verification
- **THEN** the skill SHALL NOT ask the user about it and SHALL NOT write an Author Verification subsection for it

#### Scenario: Mixed groups
- **WHEN** one group needs no tests and another needs tests, has no recorded verification and has no documented test command
- **THEN** the skill SHALL ask the user once, about the second group only

### Requirement: Update is confirmed before anything is published
The update command SHALL present everything it will do, namely any restack, any push, and the new title and body with a diff against the live body, and name a confirmation word before it restacks, pushes or edits the PR. Before the word it SHALL do only the local rebase that the `pr-branch-sync` spec defines, and the presentation SHALL name it. It SHALL proceed only when the user types that word.

#### Scenario: Word not typed
- **WHEN** the user replies with anything other than the confirmation word
- **THEN** nothing SHALL be restacked, pushed or edited, and the remote branch and the PR SHALL be as they were

#### Scenario: Body diff shown
- **WHEN** the command has a regenerated body
- **THEN** the presentation SHALL show the difference between the live body and the new body, not only the new body

#### Scenario: Body quotes the hook message
- **WHEN** the new body contains the words of the hook's own message, including `gh pr merge` or `glab mr merge`
- **THEN** the PR SHALL be edited and the hook SHALL NOT block it

#### Scenario: Plain push
- **WHEN** the branch has commits the remote head lacks and neither a restack nor a rebase was needed
- **THEN** the command SHALL push with a plain `git push`

### Requirement: Shared PR sections stay identical
The docs check SHALL fail and name both files when the "PR body template", "Author Verification" or
"Sync with the default branch" section of `toolkit/commands/jois-git/update-pr.md` differs from the same
section of `toolkit/commands/jois-git/write-pr.md`.

#### Scenario: Sections differ
- **WHEN** the "PR body template" section of `update-pr.md` differs from that of `write-pr.md`
- **THEN** the docs check SHALL fail and name both files

#### Scenario: Sync sections differ
- **WHEN** the "Sync with the default branch" section of the two files differs
- **THEN** the docs check SHALL fail and name both files

#### Scenario: Sections match
- **WHEN** all three sections are identical in the two files
- **THEN** the docs check SHALL NOT report them

## REMOVED Requirements

### Requirement: Missing tests are offered to the user to run
**Reason**: The PR commands now run the documented tests without asking, so there is no offer to accept or decline.
**Migration**: "Missing tests are run without asking" and "A run without a pass gives no passing bullet" replace it. A user who does not want a run interrupts it or says so before starting the command.
