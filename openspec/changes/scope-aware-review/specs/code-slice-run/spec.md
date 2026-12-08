# Spec Delta

## Purpose

Lets the run resume from the review of its own PR: bug and quality comments that `/jois-code:triage` sorted are fixed, validated, archived again, and the open PR is refreshed, with the same two-round cap as for failed claims.

## ADDED Requirements

### Requirement: Run fixes open review comments first
Before it picks any other stage, the run SHALL read `review-comments.md` in the slice folder when it exists. When the file holds an entry of class bug or quality with the status `open`, and fewer than two fix rounds are done in this run, the run SHALL start `/jois-code:apply` in fix mode. After the fix commit it SHALL go on through validate and archive, with the entries marked `fixed` by apply. A story-change entry and a new-scope entry SHALL NOT start a fix.

#### Scenario: Open bug comment
- **WHEN** the run starts on a slice whose `review-comments.md` holds one `open` bug entry and the slice is archived
- **THEN** it starts apply in fix mode first, then validate, then archive

#### Scenario: Only new scope
- **WHEN** `review-comments.md` holds one entry of class new scope with the status `proposed` and no open bug or quality entry
- **THEN** the run starts no fix and picks the stage from the rest of the folder

#### Scenario: No file
- **WHEN** the slice folder holds no `review-comments.md`
- **THEN** the run picks the stage as it did before this change

### Requirement: Run refreshes the open PR instead of opening one
When the slice folder holds `review-comments.md`, the PR stage of the run SHALL start `jois-git:update-pr` and not `jois-git:write-pr`. When update-pr reports that the branch has no open PR, the run SHALL start `jois-git:write-pr` instead. The run SHALL stop at the confirmation word of either command and SHALL push nothing itself.

#### Scenario: PR exists
- **WHEN** the run reaches the PR stage and `review-comments.md` is in the slice folder
- **THEN** it starts `jois-git:update-pr` and stops at its confirmation word

#### Scenario: Closed PR
- **WHEN** update-pr reports that the branch has no open PR
- **THEN** the run starts `jois-git:write-pr` and stops at its confirmation word

### Requirement: Run stops on a story change from review
The run SHALL stop and name the entry when `review-comments.md` holds an entry of class story change with the status `open` or `proposed`, and SHALL say the slice must be redrawn with `jois-story-plan` once the superseding story is accepted, then `/jois-code:triage` run again. It SHALL start no fix while such an entry is pending, because the code would be built for stories that are about to change.

#### Scenario: Story change pending
- **WHEN** the file holds a story-change entry with the status `proposed` and an `open` bug entry
- **THEN** the run starts no stage, names the story-change entry and says to plan again

## MODIFIED Requirements

### Requirement: Run picks the next stage from the slice folder
Before each stage, the run SHALL read the slice folder and pick the stage by the same rules as the "Which command is next" table of the Story to Code page: fix for an open bug or quality entry of `review-comments.md`, apply for an unticked task, validate for a missing, failed or out-of-date `validation.md`, archive for a validated slice with no `ARCHIVED.md` since the latest code commit, and write-pr (or update-pr, as the run refreshes the open PR requirement says) after that.

#### Scenario: Fresh slice
- **WHEN** the run starts on a slice whose tasks are all unticked
- **THEN** it runs apply first, then validate, then archive, then write-pr, reading the folder again before each one

#### Scenario: Resumed after a stop
- **WHEN** the run starts on a slice whose tasks are all ticked and whose `validation.md` is current with `Validated: yes`
- **THEN** it skips apply and validate and runs archive first

#### Scenario: Reduced slice
- **WHEN** the slice folder holds only `ARCHIVED.md` and `source.json`
- **THEN** the run says the slice is archived and runs no stage

#### Scenario: Fix before the rest
- **WHEN** the slice is archived and validated and `review-comments.md` holds an open quality entry
- **THEN** the run runs apply in fix mode first, because that row comes before every other

### Requirement: Run fixes failed claims for at most two rounds
When validate reports a `not met` claim, the run SHALL start apply in fix mode and then validate again. A fix round started for open review comments SHALL count in the same total. It SHALL do at most two fix rounds per run, whatever started them. When a claim is still `not met`, or a bug or quality entry is still `open`, after the second round, the run SHALL stop and name each such claim or entry with its evidence.

#### Scenario: Fixed in one round
- **WHEN** the first validate reports one `not met` claim and the validate after one fix round reports every claim `met`
- **THEN** the run goes on to archive and records the fix round in the decision log

#### Scenario: Still failing after two rounds
- **WHEN** a claim is still `not met` after two fix rounds
- **THEN** the run stops before archive and names the claim and its evidence

#### Scenario: Rounds from review count
- **WHEN** one fix round was spent on a `not met` claim and one on an open review comment, and a bug entry is still `open`
- **THEN** the run starts no third round, stops, and names the entry with its evidence

### Requirement: Run stops where a person is needed
The run SHALL stop and name the reason when: the slice is stale, a claim is `could not test`, a stage reports `blocked:` or fails, a stage asks a question the run has no default for, a story-change entry of review is pending, or write-pr or update-pr reaches its confirmation word. A stop SHALL leave the slice folder as the stages left it, so a later run resumes from it.

#### Scenario: Stale slice
- **WHEN** a stage reports that the slice is stale
- **THEN** the run stops, names the stories, and says the slice must be redrawn with `jois-story-plan`

#### Scenario: Could not test
- **WHEN** validate reports a claim as `could not test`
- **THEN** the run stops before archive and names the claim and the reason validate gave

#### Scenario: Final stop
- **WHEN** write-pr or update-pr shows its result and names its confirmation word
- **THEN** the run ends its turn there and pushes nothing

### Requirement: Run never pushes or merges
The run SHALL NOT run `git push`, open a PR or merge one by itself. Pushing and opening or refreshing the PR SHALL happen only inside write-pr or update-pr, after the user types that command's confirmation word.

#### Scenario: Branch ready
- **WHEN** archive has committed and write-pr has shown the PRs
- **THEN** nothing has been pushed until the user types the word

#### Scenario: Refresh ready
- **WHEN** archive has committed after a fix and update-pr has shown the refresh
- **THEN** nothing has been pushed until the user types the word
