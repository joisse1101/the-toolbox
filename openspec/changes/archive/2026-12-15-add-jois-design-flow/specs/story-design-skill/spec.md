# Spec Delta

## ADDED Requirements

### Requirement: Design hands drawing to the shared design loop
The skill SHALL keep its story work (scope, accepted stories, open clarifications, lexicon, the story index) in the main session, and SHALL run the shared design loop for all drawing and review. Its brief to the `ui-designer` agent SHALL carry each story in scope with its ID, Title and acceptance criteria, the lexicon terms to use, the viewports and the canvas pages for the scope's flows.

#### Scenario: A Feature is designed
- **WHEN** the user designs a Feature of three ready stories
- **THEN** the `ui-designer` agent gets the three stories with their criteria, and the main session reads no artboard

### Requirement: Design builds the index from the designer's summary
The skill SHALL build the rows of `design-index.csv` from the designer's summary: the agent SHALL report, for each criterion of its brief, the artboard file names that show it and its kind. The skill SHALL write the rows through its writer after the last review round and the deletion question.

#### Scenario: Index after a run
- **WHEN** a run ends and the user has answered the deletion question
- **THEN** `design-index.csv` holds one row per criterion with the stems the designer reported, and no row names a deleted artboard

### Requirement: Design keeps designs.json git-ignored
Before its first write to `<backlog>/designs.json`, the skill SHALL check whether git ignores it. When git does not, it SHALL add a line that ignores exactly that file, relative to the project root, to the project's `.gitignore` and say so. When git already tracks the file, it SHALL write nothing and stop, naming `git rm --cached` with the file's path for the user to run. The pointer writer SHALL refuse to write a file git does not ignore.

#### Scenario: Block not pasted
- **WHEN** the project's `.gitignore` does not ignore `.plans/habits/designs.json`
- **THEN** the skill appends `/.plans/habits/designs.json` to `.gitignore` before the write, and the report names the line

## MODIFIED Requirements

### Requirement: Design reviews its artboards after publishing
After the first draw, the skill SHALL review the artboards through the shared design loop's review rounds. In each round it SHALL also run its index checker, and report as a design problem every criterion with no artboard and every failure criterion with no error-state artboard. The UX reviewer's brief SHALL carry the criteria, so it checks each flow against them.

#### Scenario: Criterion with no artboard
- **WHEN** the review finds a criterion that the index points to no artboard
- **THEN** it reports that criterion as a design problem

## REMOVED Requirements

### Requirement: Design asks before it publishes
**Reason**: The user's request to design is the consent for every addition and change; asking each time added a step the user always answered yes.
**Migration**: The shared design loop draws right away and asks once at the end only about deletions (design-loop, "Deletions are asked once at the end").

### Requirement: Design fixes its own problems for up to two rounds
**Reason**: Replaced by the shared design loop, which runs up to 3 rounds with reviewer agents instead of the main session.
**Migration**: See design-loop, "Review runs up to three rounds split by lens" and "Design problems are fixed and story problems are passed on".

### Requirement: The review states what it could not see
**Reason**: Moved to the shared design loop so both design skills report it the same way.
**Migration**: See design-loop, "The review states what it could not see".
