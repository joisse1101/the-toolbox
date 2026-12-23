# Spec Delta

## ADDED Requirements

### Requirement: Plan delegates reading, drafting and verifying
Plan SHALL dispatch `slice-reader` before the design checkpoint, `slice-drafter` after it and `slice-verifier` after the write. A rule of this specification on how plan reads sources or drafts a slice SHALL count as met when its agent meets it. The main session SHALL NOT open the diagram conventions, an older slice, the code of the flow, an archived page, an artboard or the draft itself, unless the user asks to see one.

#### Scenario: A normal run
- **WHEN** a Feature is planned from start to freeze with no question about a source
- **THEN** the main session has read none of those files, and its transcript holds only the agents' reports about them

#### Scenario: The user questions a fact
- **WHEN** the user asks where a fact of the outline comes from
- **THEN** plan answers from the brief's source for that fact and reads only that part

### Requirement: Plan asks every question itself
Every question to the user SHALL be asked by the main session. A question an agent returns SHALL be asked before that agent's work goes on, and the answer SHALL be saved to the notes before the agent is resumed.

#### Scenario: The drafter returns a question
- **WHEN** `slice-drafter` reports a decision that is missing
- **THEN** plan asks the user, saves the answer to the notes and resumes the drafter

### Requirement: Decisions are saved as they are made
Plan SHALL add each decision, correction and deferral of the user to `.scratch/plan/<backlog>/<scope>/notes.md` in the turn it receives it, before any other step that uses it. An entry SHALL hold the question, the answer and whether it is decided or deferred. A changed answer SHALL mark the older entry as replaced and never delete it.

#### Scenario: Compaction after the checkpoint
- **WHEN** the session is compacted after the user answered six questions
- **THEN** the notes hold all six answers, and plan continues from the notes and asks none again

#### Scenario: The user changes an answer
- **WHEN** the user changes the session lifetime from 24 hours to 8 hours
- **THEN** the notes hold the new answer and mark the old one as replaced

### Requirement: Plan resumes from its working files
At the start of a run, plan SHALL look for notes whose scope overlaps the chosen scope, including those design saved, and SHALL NOT ask again a decision they settle. When unfinished work for the scope exists, it SHALL say what it found and go on from the last finished step. It SHALL read again any source that changed since the brief was written.

#### Scenario: New session after design
- **WHEN** plan starts in a new session for a Feature that design has just finished
- **THEN** it reads the notes design saved and treats their decisions as settled

#### Scenario: Notes of a wider scope
- **WHEN** design ran for an Epic and plan runs for one Feature of it
- **THEN** plan uses the Epic's notes for that Feature

#### Scenario: Backlog changed since the brief
- **WHEN** a story in scope was reworded after `brief.md` was written
- **THEN** plan has the reader run again before it uses the brief

#### Scenario: Slice already finished
- **WHEN** the notes are marked as finished
- **THEN** plan starts a new brief and uses the old decisions as a source, not as unfinished work

### Requirement: Plan stops when an agent is missing
Before it reads any source, plan SHALL check that its three agents are installed. When one is missing, it SHALL name it and the installer command, dispatch nothing and stop. It SHALL NOT do the agent's work in the main session.

#### Scenario: Agent not installed
- **WHEN** `slice-drafter` is not installed
- **THEN** plan names it with `Install-Toolkit.ps1 -Agent slice-drafter.md` and stops before the scope question

### Requirement: The slice scripts work from the draft folder
The slice writer SHALL accept a draft folder in place of the slice text, with the same checks and result. The slice read script SHALL be able to compare the stored slice with a draft folder and report a match or the parts that differ, with the canvases, copies and task count, and without printing either text.

#### Scenario: Write from a folder
- **WHEN** the writer is given a draft folder that holds a valid slice
- **THEN** it writes the same files as when the same text is sent on standard input

#### Scenario: Read-back matches
- **WHEN** the stored slice equals the draft, apart from what the writer fills in itself
- **THEN** the read script reports a match and prints no document text

#### Scenario: Read-back differs
- **WHEN** one section of the stored document differs from the draft
- **THEN** the read script names the file and the section and reports no match

#### Scenario: Draft folder outside the project
- **WHEN** the draft folder lies outside the current folder
- **THEN** the script refuses it and writes nothing

### Requirement: Plan's sources are read before the checkpoint
Before the design checkpoint, the skill SHALL have `slice-reader` read the guidelines for diagrams (`diagram-conventions`, from the skill's own `references/` folder), the stories in scope with every column, the data folder's lexicon and any existing slice for that scope.

#### Scenario: Scope already has a slice
- **WHEN** a slice exists for the chosen scope
- **THEN** the reader reads it with the stories, the lexicon and the conventions before the outline is shown

### Requirement: The draft is reviewed as files
Once `slice-drafter` has written the draft files and they pass the slice writer's `--check`, the skill SHALL give the user the paths of the draft document and `tasks.md` to open, with a short summary, the decisions and what the tasks leave out. It SHALL NOT print the document or `tasks.md` in chat unless the user asks.

#### Scenario: Draft ready for review
- **WHEN** the draft passes the check
- **THEN** the reply names both files by path and prints neither in full

### Requirement: The question names what the yes covers
Before it asks the yes/no, the skill SHALL state which stories the slice covers will be frozen by the confirmation, which are already frozen, and which cannot be frozen because they have no ID. The one yes/no SHALL cover writing the slice, correcting it after verify, and freezing its stories once verify finds nothing critical.

#### Scenario: One question for the whole run
- **WHEN** the user answers yes and verify then finds a slice problem that is corrected
- **THEN** the corrected slice is written and its stories are frozen with no second question

### Requirement: The freeze waits for the write and verify
The skill SHALL freeze the stories only after the verify stage, as the `frozen-stories` capability describes. It SHALL NOT freeze any story when the slice write was rejected, its read-back did not match, or verify reported a critical finding that is still open.

#### Scenario: Read-back does not match
- **WHEN** the stored slice differs from the draft after the write
- **THEN** no story is frozen

### Requirement: Plan writes data only through its own scripts
The skill SHALL write the slice and the context map through its own writer scripts. The freeze SHALL happen only after the user confirms and only through its own validated freeze writer, which changes no other cell of the backlog.

#### Scenario: Freeze changes one cell per story
- **WHEN** the freeze writer runs for two confirmed stories
- **THEN** only their `Frozen` cells differ from the backlog before it

### Requirement: Story and term changes go through propose
The skill SHALL NOT run the writer scripts of the other story skills itself. A change to a story or a term SHALL be made by `jois-story-propose` (or `/jois-story:propose`), loaded in the same session, under its own checks and yes/no.

#### Scenario: A term needs a new definition
- **WHEN** the user asks to change a lexicon term during a plan run
- **THEN** plan writes nothing to the lexicon and offers `jois-story-propose`

### Requirement: Plan's working files stay in scratch
The skill's working files (the notes, the brief and the draft) SHALL stay under `.scratch/` in the current folder. They are not part of the data, and plan SHALL NOT stage or commit them.

#### Scenario: Commit after a finished run
- **WHEN** plan commits the slice
- **THEN** no file under `.scratch/` is staged

### Requirement: Slice problems are corrected without a second question
A problem that belongs to the slice (a missing task, a wrong step id, a failing check) SHALL be corrected in the draft by `slice-drafter` and written through `write-diagram.mjs` without a second yes/no, then read back and verified again, up to 2 rounds.

#### Scenario: Two rounds used
- **WHEN** a slice problem is still reported after the second correction round
- **THEN** plan corrects no further and treats the finding as open

### Requirement: Other findings are listed, not fixed
A finding that belongs to a story, a `TBC` decision, an open clarification question or a project-check warning SHALL NOT be auto-fixed. Plan SHALL list it in its report with the owner verify names.

#### Scenario: Story finding
- **WHEN** verify reports a criterion that contradicts another story
- **THEN** plan changes neither story and lists the finding with its owner

### Requirement: A verify that did not run is not a pass
When `jois-story-verify` is not installed, or its checks are not in the verifier's context, plan SHALL say verify was not run and why, SHALL NOT count it as passed, and SHALL freeze nothing until the user says to freeze without it.

#### Scenario: The user agrees to freeze without verify
- **WHEN** verify was not run and the user says to freeze without it
- **THEN** plan freezes the stories and its report says verify was not run

### Requirement: The checkpoint shows the tables
Plan SHALL show the slice's proposed tables at the design checkpoint, and SHALL ask which kind of store each new table belongs to when the stories do not say.

#### Scenario: Kind of store not stated
- **WHEN** no story says whether a new table is a system of record or a cache
- **THEN** plan asks the user at the checkpoint

### Requirement: Tasks refer to columns and do not list them
The slice's tasks SHALL refer to columns as `` `table.column` `` and SHALL NOT restate the columns.

#### Scenario: Task that creates a table
- **WHEN** a task creates a table of `## Data model`
- **THEN** it names the table and the columns it needs by reference, and holds no column list

## MODIFIED Requirements

### Requirement: Draft, confirm, write
The skill SHALL hold the design checkpoint, have the draft files written and checked, let the user review them, ask one yes/no, and run the slice writer without `--check` only after the user confirms. After the write it SHALL read the slice back in the same turn and call it written only when the read-back matches, never on the writer's reply alone. A rejected write SHALL be fixed and resent.

#### Scenario: Nothing is written before the yes
- **WHEN** the user has not answered the yes/no
- **THEN** the slice writer has not been run without `--check` and no story is frozen

#### Scenario: Read-back mismatch
- **WHEN** the slice read back differs from what was sent
- **THEN** the skill names each file and section that differs, writes the draft again and compares again, and no story is frozen until the read-back matches

#### Scenario: Document too long for one reply
- **WHEN** the document is too long to show in one reply
- **THEN** the skill still gives the file paths and the summary, and does not show the document in sections

#### Scenario: Review by opening the files
- **WHEN** the draft passes the check
- **THEN** the reply before the question gives the path of each draft file, the summary, the decisions and what is left out, and holds no diagram and no full section of the document

#### Scenario: The user changes the draft
- **WHEN** the user asks for a change, or edits a draft file by hand, before answering yes
- **THEN** the change is in the draft files, the check passes on them again, the reply names what changed by file and section, and the yes/no is asked again

#### Scenario: The user asks to see the text
- **WHEN** the user asks to see a section in chat
- **THEN** the skill prints that section only

#### Scenario: The question names what will be frozen
- **WHEN** the skill is about to ask the yes/no for a slice that covers four stories, one already frozen and one without an ID
- **THEN** the reply before the question says that two stories will be frozen once verify finds nothing critical, that one is already frozen and that one cannot be frozen for lack of an ID

#### Scenario: Frozen after the confirmed write
- **WHEN** the user answers yes, the slice read-back matches and verify leaves no critical finding open
- **THEN** the skill freezes the stories the slice covers and reads the backlog back before it calls them frozen

#### Scenario: Rejected slice freezes nothing
- **WHEN** the slice writer rejects the write after the yes
- **THEN** no story is frozen, and the skill fixes the slice and asks again

### Requirement: Never writes outside diagrams
The skill itself SHALL write only the slice, the copies of its design artboards in the slice's `designs/` folder, the context map, and the `Frozen` flag of the stories a confirmed slice covers (see `frozen-stories`). It SHALL NOT write the proposals, the reviews, the lexicon or anything in the target repo, and SHALL NOT change any field of a story other than the `Frozen` flag.

#### Scenario: Asked to change a story
- **WHEN** the user asks to change a story during the session
- **THEN** the skill does not change it itself; it offers `jois-story-propose` for the change and, once the user agrees, loads it

#### Scenario: The skill never calls a story writer
- **WHEN** the skill is drafting, checking or writing a slice
- **THEN** it runs no writer of `jois-story-propose` or `jois-story-review`

#### Scenario: Freeze after the confirm
- **WHEN** the user confirms a slice that covers `B1-IAM-0001` and `B1-IAM-0002`
- **THEN** after the slice is written the skill runs its freeze writer for those two stories, and the backlog differs only in their `Frozen` cells

#### Scenario: Freeze refused for a story with no ID
- **WHEN** a slice covers a story with no ID
- **THEN** the freeze writer refuses that story, the story stays not frozen, and the skill tells the user which story it could not freeze and why

#### Scenario: Asked to edit story text
- **WHEN** the user asks the skill to reword a story's acceptance criterion, whether or not the story is frozen
- **THEN** the skill writes nothing to the story and offers `jois-story-propose` for the change; for a frozen story it also says that a change needs a superseding story

#### Scenario: Design copies stay in the slice folder
- **WHEN** plan saves the copies of a slice's artboards
- **THEN** every file it saved is under `<slice folder>/designs/`, and no file of the target repo changes

### Requirement: The slice is verified before it is frozen
After the read-back of a written slice matches, `jois-story-plan` SHALL dispatch a fresh `slice-verifier` agent, which runs the checks of `jois-story-verify` on that slice, and its `allowed-tools` SHALL include `Agent`. Plan SHALL freeze the stories only when no critical finding is open. When one stays open, it SHALL freeze nothing and SHALL say which finding blocks the freeze and what the user can do.

#### Scenario: A slice problem is corrected and the stories freeze
- **WHEN** verify finds a criterion with no task and the corrected slice passes the second verify
- **THEN** plan writes the corrected slice, reads it back, reports the correction, and freezes the stories

#### Scenario: A critical finding stays open
- **WHEN** the second verify round still reports a failing diagram check
- **THEN** plan freezes no story, names the finding, and ends without a further write

#### Scenario: Open decisions do not block the freeze
- **WHEN** verify reports only a `TBC` decision and an open clarification question, both warnings
- **THEN** plan lists them in its report and freezes the stories

#### Scenario: Verify not installed
- **WHEN** `jois-story-verify` is not installed
- **THEN** plan says verify was not run, freezes nothing, and asks whether to freeze without it

### Requirement: Plan draws stored data to the data-model rules
When the slice adds or changes stored data, plan SHALL have `slice-reader` propose the tables before the design checkpoint and `slice-drafter` draw them in `## Data model`, each with the rules of `jois-data-model-principles` loaded in its own context. The section SHALL hold the ER diagram, the constraints table and the entity-to-table mapping.

#### Scenario: Slice adds a table
- **WHEN** a slice's stories need a new stored entity
- **THEN** the checkpoint shows the proposed table, the main session has not loaded the skill, and the draft holds the table in the ER diagram and gives each of its foreign keys a constraints row with its `ON DELETE` behaviour and its index

#### Scenario: Slice stores nothing
- **WHEN** a slice adds or changes no stored data
- **THEN** the draft SHALL hold `None` with its reason under `## Data model`

#### Scenario: Data kept outside a relational database
- **WHEN** a slice keeps its data in a store that is not relational, such as browser local storage
- **THEN** plan SHALL write `None` under `## Data model` and name that store as the reason

#### Scenario: Implementation overview points to the section
- **WHEN** a slice has an ER diagram
- **THEN** the database step of `## Implementation overview` names the tables of `## Data model` and lists no columns

#### Scenario: Skill not installed
- **WHEN** an agent reports that the rules of `jois-data-model-principles` are not in its context
- **THEN** plan SHALL say so once, name `Install-Toolkit.ps1 -Skill jois-data-model-principles`, and go on without the rules
