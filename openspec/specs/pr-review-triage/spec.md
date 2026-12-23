# pr-review-triage Specification

## Purpose
Measures the comments on the PR of a slice against the frozen stories and the project's rules, so a reviewer's request grows the scope only through a story the user approves, and a real defect is fixed without a debate.

## Requirements

### Requirement: Triage takes one PR and finds its slice
The command `/jois-code:triage` SHALL take an optional PR number, and without one SHALL use the open PR of the current branch. It SHALL find the slice from the slice blocks of the PR body's Scope subsection, else from the slice folders whose commits are on the branch. When it cannot settle exactly one slice, it SHALL ask the user and read no comment before the answer.

#### Scenario: PR number given
- **WHEN** the user runs `/jois-code:triage 12` and the body of PR 12 has a Scope block headed `streaks`
- **THEN** triage works on the slice `streaks` and reads the comments of PR 12

#### Scenario: No argument
- **WHEN** the user runs `/jois-code:triage` on a branch with one open PR
- **THEN** triage uses that PR

#### Scenario: No open PR
- **WHEN** the current branch has no open PR and no number is given
- **THEN** triage reads no comment, says there is no open PR and stops

#### Scenario: Two slices
- **WHEN** the PR body names two slices
- **THEN** triage asks which one and reads no comment until the user answers

#### Scenario: Reduced slice with a backup
- **WHEN** the slice folder holds only `ARCHIVED.md` and `source.json` and a backup exists
- **THEN** triage restores the files, says so, and sorts the comments

#### Scenario: Reduced slice
- **WHEN** no backup exists, such as on another machine
- **THEN** triage says the working files are gone and writes nothing

### Requirement: Triage reads the comments and the user's own login
Triage SHALL read the review comments and the conversation comments of the PR with the host's API call (`gh api` on GitHub, `glab api` on GitLab), and the user's own login with the host's user call. It SHALL skip a thread the host marks resolved. It SHALL call a comment the user's own when its author equals that login, and a teammate's otherwise, a bot included. It SHALL read from the host and SHALL write to it only as the replies requirement says.

#### Scenario: Own comment
- **WHEN** the user's login is `alice` and a comment's author is `alice`
- **THEN** triage marks the comment as the user's own

#### Scenario: Teammate comment
- **WHEN** a comment's author is `bob`
- **THEN** triage marks it as a teammate's

#### Scenario: Resolved thread
- **WHEN** a review thread is marked resolved on the host
- **THEN** triage leaves its comments out of the sort

#### Scenario: Login cannot be read
- **WHEN** the call for the user's login fails
- **THEN** triage treats every comment as a teammate's and says so

### Requirement: Triage sorts each comment into one of four classes
Triage SHALL sort each unresolved comment as exactly one of: bug (the code breaks an acceptance criterion of a frozen story), quality (it breaks a project rule), story change (the story itself is wrong) or new scope (the request is outside the stories). A comment that is only a question or praise SHALL be listed apart and sorted as none of the four.

#### Scenario: A comment is a request
- **WHEN** a comment says the code breaks a criterion
- **THEN** triage sorts it as exactly one of the four classes

#### Scenario: Not a request
- **WHEN** a comment only asks why a name was chosen
- **THEN** triage lists it apart with a suggested answer and sorts it as none of the four

### Requirement: Each sort carries its evidence
A bug SHALL name the acceptance criterion id and its verdict in `validation.md`. Quality SHALL name the rule, `CLAUDE.md` section or wiki line the code breaks. A story change SHALL name the story and the criterion said to be wrong. New scope SHALL show that the PR body's "Out of scope" list and the stories do not cover the request.

#### Scenario: Bug with evidence
- **WHEN** a comment says a streak does not reset after a missed day and a criterion of the story says it resets
- **THEN** triage sorts it as a bug and cites the criterion id and its verdict from `validation.md`

#### Scenario: Quality with evidence
- **WHEN** a comment says a function breaks a rule of the project's `CLAUDE.md`
- **THEN** triage sorts it as quality and cites that rule

#### Scenario: New scope with evidence
- **WHEN** a comment asks for weekly reports and the PR body's out-of-scope list and the stories do not mention them
- **THEN** triage sorts it as new scope and cites the list and the stories it checked

### Requirement: Triage never grows the scope by a guess
When triage cannot tell a bug from new scope, it SHALL ask the user with AskUserQuestion, naming the comment and the criterion in doubt, and SHALL NOT sort it until the user answers. It SHALL NOT take the reading that makes the work larger as a default.

#### Scenario: Unclear comment
- **WHEN** a comment could mean a missed criterion or a new feature
- **THEN** triage asks the user which it is and writes no entry for it before the answer

### Requirement: Triage writes a local working file
Triage SHALL write `slices/<slice>/review-comments.md` in the slice folder, one entry per sorted comment with its comment id, author kind (own or teammate), class, evidence and status. The status SHALL be one of `open`, `fixed`, `proposed` or `replied`. A rerun SHALL keep the entries already there, SHALL add entries for new comments only, and SHALL NOT write an entry again for a comment id it holds. Triage SHALL write no other file in the slice folder, and SHALL NOT stage the file.

#### Scenario: First run
- **WHEN** triage sorts three comments
- **THEN** `review-comments.md` holds three entries, each with id, author kind, class, evidence and status

#### Scenario: Rerun after a new comment
- **WHEN** the file holds two entries and the PR has one more unresolved comment
- **THEN** triage adds one entry and leaves the two as they were

#### Scenario: Nothing to sort
- **WHEN** the PR has no unresolved comment
- **THEN** triage writes no file and says so

### Requirement: Bug and quality entries open a fix
Triage SHALL write an entry sorted as bug or quality with the status `open`, whoever wrote the comment, so that `/jois-code:apply` in fix mode takes it. Triage SHALL NOT ask the user before it does so for the user's own comment. It SHALL end by naming `/jois-code:run slice <backlog>/<slice>` as the next command, which fixes, validates, archives and refreshes the PR.

#### Scenario: Own bug comment
- **WHEN** the user's own comment is sorted as a bug
- **THEN** the entry is written `open` without a question

#### Scenario: Teammate bug comment
- **WHEN** a teammate's comment is sorted as a bug
- **THEN** the entry is written `open`, and the reply to the teammate still waits for the confirmation word

### Requirement: Story change and new scope go through a story
For a story change, triage SHALL draft a superseding story, and for new scope a new proposed story, and SHALL start `jois-story-propose` with the Skill tool, so a story is written only after that skill's own yes/no. Triage SHALL write no story itself. Afterwards it SHALL set the entry to `proposed` when a story was written, and leave it `open` when the user declined.

#### Scenario: New scope
- **WHEN** a comment asks for something outside the stories
- **THEN** triage drafts a new proposed story, starts `jois-story-propose`, and says the PR is not held up

#### Scenario: User declines the story
- **WHEN** the user answers no in `jois-story-propose`
- **THEN** no story is written and the entry stays `open`

### Requirement: A story change sends the slice back to plan
For a story change triage SHALL say the slice must be redrawn with `jois-story-plan` once the superseding story is accepted. A new scope SHALL NOT hold up the PR.

#### Scenario: Story change
- **WHEN** a comment shows an acceptance criterion is wrong
- **THEN** triage drafts a story whose Notes carry `Supersedes: <ID> <Title>`, starts `jois-story-propose`, and says the slice goes back to plan

#### Scenario: Superseding story planned
- **WHEN** triage runs again and `UC-<slice>.md` now lists the superseding story
- **THEN** triage sets that story-change entry to `fixed`

### Requirement: Replies cite their evidence and wait for the word
Triage SHALL draft one reply per comment, citing the entry's evidence. It SHALL show every draft, name one confirmation word, and post nothing before the user types that word in a message sent after the prompt. One word SHALL cover the replies listed in that run only. It SHALL set an entry to `replied` after posting, unless the entry is `open` and waits for a fix. It SHALL pass each reply body from a file, never inline, and SHALL never resolve a thread or post a reply the user did not see.

#### Scenario: Drafts shown
- **WHEN** triage has sorted four comments
- **THEN** it shows four drafts, names a confirmation word and ends its turn with nothing posted

#### Scenario: Word typed
- **WHEN** the user types the word
- **THEN** triage posts the four replies and posts no other

#### Scenario: Feature approval is not the word
- **WHEN** the user answers "looks good"
- **THEN** triage posts nothing and repeats the word

#### Scenario: A later run
- **WHEN** triage runs again and finds a new comment
- **THEN** it names a new word for that reply, and the earlier word does not cover it

### Requirement: Insisting does not override the evidence
When a reviewer disagrees with a reply that cited evidence, triage SHALL NOT change the class to fit the reviewer. The reviewer's request SHALL become a story change or new scope, so the scope changes only through a story the user approves.

#### Scenario: Reviewer insists
- **WHEN** a reviewer repeats a request that triage sorted as new scope after reading the reply
- **THEN** the entry stays new scope and triage offers a proposed story for it

### Requirement: Triage is manual and never merges
The command SHALL declare `disable-model-invocation: true`. It SHALL carry a hook in its frontmatter that blocks the same merge commands and flags as the hook of `write-pr`, on both hosts. It SHALL NOT push, commit, or edit code.

#### Scenario: Not started unprompted
- **WHEN** a session starts with the command installed and the user has not asked for it
- **THEN** Claude does not start it

#### Scenario: Merge attempted
- **WHEN** a merge command is attempted in a session where triage has been invoked
- **THEN** the hook blocks it

### Requirement: Triage is described in the docs
The Story to Code page SHALL have a section "When a PR fails review" that says what each class does, that no reviewer overrules the stories, and what to type next. The command page SHALL describe the command.

#### Scenario: Reader after a failed review
- **WHEN** a reader opens "When a PR fails review"
- **THEN** it names `/jois-code:triage`, the four classes and the confirmation word before a reply is posted

### Requirement: Triage restores a reduced slice
For a reduced slice (`ARCHIVED.md` and no `tasks.md`) triage SHALL restore the working files from the backup before it sorts any comment. When there is no backup it SHALL say the working files are gone, write nothing and stop.

#### Scenario: Earlier answers come back
- **WHEN** the backup holds `review-comments.md` from an earlier round
- **THEN** triage does not sort those comments again

### Requirement: Triage removes restored files when no work is left
When triage restored a slice, it SHALL remove the working files again, backing them up first, and move the slice back to `slices/archived/<slice>/`, once no entry of `review-comments.md` is `open` or `proposed` and no reply waits for the confirmation word. Otherwise it SHALL keep them and say the next archive removes them.

#### Scenario: Only questions
- **WHEN** the new comments are all questions
- **THEN** the slice folder is reduced again after the replies and is back in `slices/archived/`, and git shows no change in the slice's two folders

#### Scenario: A bug to fix
- **WHEN** an entry is `open`
- **THEN** the files stay for apply's fix mode
