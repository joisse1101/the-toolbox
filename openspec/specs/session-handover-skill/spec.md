# session-handover-skill Specification

## Purpose

Lets the user hand the work of an open Claude Code session to a later one: the session writes its own handover note and saves it to the Ledger as a follow-up.

## Requirements

### Requirement: Only the user starts the handover
The toolkit SHALL hold a skill `jois-session-handover` that the user starts with an optional note. Claude SHALL NOT start it by itself.

#### Scenario: Started with a note
- **WHEN** the user types `/jois-session-handover check the open PR first`
- **THEN** the handover file holds that text on its `User's note` line

#### Scenario: Started without a note
- **WHEN** the user types `/jois-session-handover`
- **THEN** the handover is written without a `User's note` line

#### Scenario: Not offered to Claude
- **WHEN** a session starts with the skill installed
- **THEN** the skill's front matter carries `disable-model-invocation: true`

### Requirement: The session writes its handover file itself
The skill SHALL make the running session write the file from its own context, without another Claude run. The file SHALL lie in the `memory` folder beside the session's transcript and be named `handover-<slug>-<first 8 characters of the session id>.md`.

#### Scenario: First handover of a session
- **WHEN** the session has no handover file
- **THEN** one file with that name form exists in the memory folder, which is created when it is missing

#### Scenario: Session in a git worktree
- **WHEN** the session runs in a git worktree
- **THEN** the file lies beside that session's transcript, not in the memory folder of the main checkout

### Requirement: The handover file has a fixed form
The file SHALL have a front matter that a YAML parser reads, then the sections Goal, Done, Open decisions, Next step and Files touched, in that order and with no other heading. It SHALL be shorter than 8,000 characters and SHALL hold no password, key or token.

#### Scenario: Title in the front matter
- **WHEN** the file is written with the title `Login timeout`
- **THEN** a YAML parser reads its `name` as one text value that contains `Login timeout`

#### Scenario: Section with nothing to say
- **WHEN** the session has no open decision
- **THEN** the Open decisions section is there and says `None`

### Requirement: One handover file per session
A session SHALL have at most one handover file. A repeated run SHALL reuse it.

#### Scenario: Nothing new was done
- **WHEN** the user runs the skill again with no work done since the file was written
- **THEN** the same file is saved unchanged, except its note line when the user gave a new note, and no second file exists

#### Scenario: The work moved on
- **WHEN** the user runs the skill again after more work
- **THEN** the same file is updated and no second file exists

### Requirement: The handover is listed in the memory index
The skill SHALL add one line that links to the handover file at the end of `MEMORY.md` in the same folder, and SHALL leave every other line as it was.

#### Scenario: File is already listed
- **WHEN** a line of `MEMORY.md` already links to the file
- **THEN** `MEMORY.md` is unchanged

### Requirement: The skill touches nothing else
The skill SHALL change no file but the handover file and `MEMORY.md`, and SHALL commit nothing. It SHALL say that the user's command allows finding the memory folder and writing these two files outside the project.

#### Scenario: Project rule forbids files outside the project
- **WHEN** the user runs the skill in a session that loads the `jois-env-stay-in-repo` rule
- **THEN** the session writes the two files without asking, and touches no other file outside the project

### Requirement: The handover is saved to the Ledger
The skill SHALL call `save_handover` with the session's id, the bare file name and the note. It SHALL look for a tool that is available but not loaded before it treats the tool as missing. When more than one server offers the tool, it SHALL ask which one to use.

#### Scenario: Saved
- **WHEN** `save_handover` succeeds
- **THEN** the reply names the follow-up number and the title it returned

#### Scenario: Tool is not loaded yet
- **WHEN** the session lists `save_handover` only as a tool to load on demand
- **THEN** the session loads it and calls it

### Requirement: A failed save keeps the note
When the handover is not saved to the Ledger, the skill SHALL keep the file, and the reply SHALL say why it was not saved, name the file and say what to do.

#### Scenario: Tool is missing
- **WHEN** no connected server offers `save_handover`
- **THEN** the file is kept, and the reply says that the session is not connected to the Ledger and how to connect it

#### Scenario: Server cannot be reached
- **WHEN** the Ledger's server is set up but does not answer
- **THEN** the file is kept, and the reply says to start the Ledger and type the command again

#### Scenario: Tool answers with an error
- **WHEN** `save_handover` returns an error
- **THEN** the file is kept, and the reply gives the error in its own words

### Requirement: The docs name what the skill needs
The Toolkit Guide SHALL list the skill and the domain `session`, and SHALL say that the skill needs an MCP server that offers `save_handover` and what happens without it.

#### Scenario: Reader has no such server
- **WHEN** a user reads the skill's entry in the Toolkit Guide
- **THEN** the entry says that the note is still kept in its file
