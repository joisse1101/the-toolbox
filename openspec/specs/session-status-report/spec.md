# session-status-report Specification

## Purpose

Lets the user of a long session ask at any moment what is done, what is running, what comes next and what waits for them, in one short report that is built from the real state and not from memory.

## Requirements

### Requirement: Only the user starts the report
The toolkit SHALL hold a skill `jois-session-status` that the user starts with an optional list of names. Claude SHALL NOT start it by itself. It SHALL work in any session, also one that was not started with `/jois-session-orchestrate`.

#### Scenario: Not offered to Claude
- **WHEN** a session starts with the skill installed
- **THEN** the skill's front matter carries `disable-model-invocation: true`

#### Scenario: Session without a mission file
- **WHEN** the user starts the skill in a session that has no `.scratch/orchestrate/mission.md`
- **THEN** the report takes the goal, the sub-sessions and what needs the user from the conversation

### Requirement: The report has fixed parts in a fixed order
The report SHALL show, in this order: the goal with the time, what needs the user, the sub-sessions, the slices, the planning, the OpenSpec changes, and one next step with its reason. Slices, planning and changes SHALL be tables with a name, a state and a detail. A part with nothing in it SHALL be left out.

#### Scenario: Only OpenSpec changes
- **WHEN** the session works on OpenSpec changes in a project without a backlog
- **THEN** the report has no slices part and no planning part

#### Scenario: Something waits for the user
- **WHEN** a sub-session waits for an answer
- **THEN** the report lists it as a numbered item directly under the goal

### Requirement: The report covers this session
The report SHALL show the slices, plans and changes that this session works on, or those the user named after the command. Everything else SHALL be one line that counts it. When the session cannot tell which names are its own, the report SHALL cover the whole project and say so.

#### Scenario: Other work in the project
- **WHEN** the session works on two changes and the project holds three more
- **THEN** the changes table holds the two, and one line counts the three others

#### Scenario: Name that does not exist
- **WHEN** a name matches no slice, feature or change
- **THEN** the report names it as not found and still shows the rest

### Requirement: The facts come from a script
A script SHALL read the state of slices, planning and changes from the files and git and print the current time and finished table rows. The session SHALL NOT read those files itself and SHALL NOT start an agent for the report.

#### Scenario: Large backlog
- **WHEN** the project holds many slices and stories
- **THEN** only the rows of the report reach the session, not the files they were read from

### Requirement: The report changes nothing
The skill and its script SHALL change no file, branch, worktree or session, and SHALL NOT fetch. When the repository holds branches fetched from a remote, the report SHALL say that merged work is known as of the last fetch.

#### Scenario: Repository is unchanged
- **WHEN** the script runs in a repository with slices, changes and uncommitted edits
- **THEN** every file of the repository, git's own included, is the same as before

### Requirement: Slices show done, running and next
The slices table SHALL show each slice as done, running, in progress, next, can start, waiting, blocked, needs you or not on the default branch yet. Done SHALL say whether it is merged or on a branch. Running and in progress SHALL show ticked and total tasks. Waiting, blocked and needs you SHALL show the reason. At most one slice SHALL be next.

#### Scenario: Slice is being built
- **WHEN** a session is building a slice in the build worktree and 9 of its 14 tasks are ticked there
- **THEN** its row says running, with 9 of 14 tasks

#### Scenario: Next slice
- **WHEN** two slices can start
- **THEN** the first in the run order is next and the other can start

#### Scenario: Next slice waits for the running one
- **WHEN** no slice can start and the first waiting slice needs the one that is running
- **THEN** the waiting slice is next, and its row names what it waits for

#### Scenario: Built in another worktree
- **WHEN** the branch of a slice is checked out in a worktree other than the build worktree
- **THEN** its row says in progress, with the ticked and total tasks from that worktree

### Requirement: Planning shows what is planned and what is next
The planning table SHALL show one row per Feature: planned when all its stories are frozen, partly planned with the counts when some are, and not planned otherwise. The first Feature in backlog order that is not fully planned and whose open stories all have a finished design or need none SHALL be next. A design is finished when it matches the story and has no gap, the same rule as for freezing a story. The row SHALL say how many of its open stories have a finished design or need none.

#### Scenario: Some stories are planned
- **WHEN** 2 of the 5 stories of a Feature are frozen
- **THEN** its row says partly planned, 2 of 5 stories

#### Scenario: No Feature is designed
- **WHEN** every Feature that is not fully planned has an open story without a finished design
- **THEN** no Feature is next, and the rows say how many stories have a finished design

#### Scenario: Design with gaps
- **WHEN** an open story has one criterion with an artboard and one without
- **THEN** the story does not count as designed, and its Feature is not next

#### Scenario: Story changed after its design
- **WHEN** a criterion of an open story was reworded after the story was designed
- **THEN** the story does not count as designed

#### Scenario: The user agreed another order
- **WHEN** the conversation holds an agreed order that differs from the backlog order
- **THEN** the report shows that order's first open Feature as next

### Requirement: Changes show which is done and which is next
The changes table SHALL show each OpenSpec change as done, in progress, next, not started, waiting or blocked, read from the default branch, the branch `feat/<name>` and the working folder. Done SHALL say whether it is merged or on a branch. In progress SHALL show ticked and total tasks. A change SHALL wait for the changes that its `Depends on:` line names until they are done.

#### Scenario: Finished on its branch
- **WHEN** a change is archived on `feat/<name>` and not on the default branch
- **THEN** its row says done, and names the branch as not merged

#### Scenario: Stopped change
- **WHEN** the newest commit of `feat/<name>` is a work-in-progress commit
- **THEN** its row says blocked, with the stage from that commit

#### Scenario: Next change
- **WHEN** one change is in progress and another that depends on it is not started
- **THEN** the second is next, and its row names the change it waits for

### Requirement: Finished work is kept short
The script SHALL list all done work that is not merged and the five newest merged items of each table, and SHALL count the older ones in one line. It SHALL list at most ten open rows per table besides the running, blocked and next ones, and SHALL count the rest.

#### Scenario: Many finished slices
- **WHEN** 12 slices are merged
- **THEN** the table lists the five newest and one line says that 7 more are done

### Requirement: Git wins over the conversation
When the conversation or the mission file says something else than the script, the report SHALL show the script's state and name the difference in one line.

#### Scenario: Work finished unnoticed
- **WHEN** the mission file lists a slice as running and git shows it as merged
- **THEN** the report shows it as done and says that the mission file is out of date

### Requirement: Missing sources are named
When a source cannot be read, the report SHALL say which one and why in one line and SHALL still show the parts that could be read. It SHALL NOT fill a gap with a guess.

#### Scenario: Plan skill is not installed
- **WHEN** the project has a backlog and `jois-story-plan` is not installed
- **THEN** the report says that slices and planning need that skill, and still shows the changes

#### Scenario: Sessions cannot be listed
- **WHEN** the running Claude sessions cannot be listed
- **THEN** the report says that a running slice may be shown as not running

### Requirement: The docs tell when to use the report
The Toolkit Guide SHALL list the skill and say when to use it instead of `/jois-code:run-slices status`, `/jois-session-orchestrate` without tasks and `/jois-session-handover`. Task Recipes SHALL hold a recipe for finding out where a long session stands.

#### Scenario: Reader looks for the state of a session
- **WHEN** a user reads the skill's entry in the Toolkit Guide
- **THEN** the entry says that it changes nothing and which of the other three resumes, builds or hands over
