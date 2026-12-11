# Spec Delta

## ADDED Requirements

### Requirement: Design block names the artifact, page and artboard
When the conversation holds a design on a claude.ai design canvas, the command SHALL write a design block in the Design / Visuals section of a feature or task issue. The block SHALL name the artifact, then for each artboard its page, its label as the canvas shows it, its file name and the element that changed on it, and SHALL carry the date the issue is written.

#### Scenario: Boards edited in place
- **WHEN** the design added a card to two existing boards of one artifact
- **THEN** the block SHALL name the artifact once and list each board with its page, label, file name and the card that is new on it

#### Scenario: No design
- **WHEN** the conversation holds no design
- **THEN** the issue SHALL have no design block and no Design / Visuals heading

#### Scenario: Bug issue
- **WHEN** the issue is a bug
- **THEN** the command SHALL NOT add a design block

### Requirement: Artboards are the source of truth
The design block SHALL say that where the issue text and an artboard differ in layout, wording, states or interactions the artboard is followed and the difference is reported, and that an artboard which cannot be built as drawn is built the nearest buildable way with the deviation recorded.

#### Scenario: Statement present
- **WHEN** a design block is written
- **THEN** it SHALL contain the source-of-truth statement with both the "report the difference" and the "record the deviation" parts

### Requirement: Design names come from the conversation only
The command SHALL take the artifact name, page names, artboard labels, file names and changed elements from the user's words and the conversation, and SHALL NOT open an artifact or invent a name. When a design is mentioned and any of these is missing, it SHALL ask for the missing names in its one numbered list, with a proposed value where the conversation supports one, and end its turn.

#### Scenario: Names in the conversation
- **WHEN** the conversation lists the artifact title, the pages and the board file names
- **THEN** the command SHALL use them in the block and ask nothing about the design

#### Scenario: A file name is missing
- **WHEN** the user mentions a design and the conversation gives a board's label but not its file name
- **THEN** the command SHALL ask for the file name in its numbered list and create nothing

#### Scenario: Nothing is invented
- **WHEN** the conversation names the artifact but no page
- **THEN** the block SHALL NOT contain a page name the conversation did not give

### Requirement: No artifact link in the issue
The title and body of an issue SHALL NOT contain a claude.ai artifact link. A link in the user's text or in the conversation SHALL NOT be copied into the draft, and the command SHALL say at confirmation that it left the link out and used names.

#### Scenario: Link in the conversation
- **WHEN** the design was shared in the conversation as a link
- **THEN** the draft SHALL name the artifact and its boards and contain no link, and the presentation SHALL say the link was left out

### Requirement: One acceptance criterion per artboard and one for interactions
For an issue with a design block, the acceptance criteria of a feature, or the Definition of Done of a task, SHALL include one criterion per artboard that says the page matches the artboard at its width (1440 px for a desktop artboard, 390 x 844 for a phone artboard) in each state the conversation names for it, and one criterion for the interactions the artboards show.

#### Scenario: Two boards, three states
- **WHEN** a desktop board and a phone board each show three states
- **THEN** the criteria SHALL name each board with its width and its three states

#### Scenario: States not named
- **WHEN** the conversation names no states for a board
- **THEN** its criterion SHALL read "in each state the artboard shows" and SHALL NOT list states

#### Scenario: No interaction named
- **WHEN** the conversation names no interaction
- **THEN** the issue SHALL NOT carry an interactions criterion

### Requirement: Prose defers look and wording to the artboards
For an issue with a design block, the Proposed Solution of a feature, or the Scope of a task, SHALL describe behaviour and where the change goes in the code, and SHALL leave layout, look and wording to the artboards. It SHALL quote artboard text only where the code must hold that text exactly.

#### Scenario: Layout detail in the conversation
- **WHEN** the conversation describes a card's spacing and colours
- **THEN** the Proposed Solution SHALL NOT repeat them and SHALL point to the artboard

#### Scenario: Text the code must hold
- **WHEN** a state's message must appear word for word in the code
- **THEN** the Proposed Solution MAY quote that message

### Requirement: Design block ends with a how-to-check line
The design block SHALL end with one line telling the next session to run the `ui-reviewer` agent on the artboards listed, before it calls the change done. The line SHALL name that agent and SHALL NOT name any skill.

#### Scenario: Line present
- **WHEN** a design block is written
- **THEN** its last line SHALL tell the reader to run the `ui-reviewer` agent on the listed artboards before the change is done

### Requirement: Design block in a repository template
When the repository's template for the type has a section for designs, the block SHALL go in that section. Otherwise the command SHALL add a Design / Visuals section after the template's last section and SHALL say at confirmation that it added one.

#### Scenario: Template without a design section
- **WHEN** the repository's feature template has no design or visuals section
- **THEN** the command SHALL append a Design / Visuals section with the block and name the addition at confirmation

## MODIFIED Requirements

### Requirement: Task template
A task issue SHALL have the sections Summary, Background / Context, Scope and Definition of Done, and
optionally Testing & Verification, Dependencies / Blockers and Design / Visuals.

#### Scenario: Task sections
- **WHEN** a task issue is drafted that names a prerequisite PR and gives no test plan
- **THEN** it SHALL have the four required sections and Dependencies / Blockers, and no Testing & Verification section

#### Scenario: Task with a design
- **WHEN** a task issue is drafted for a change that was designed on a canvas
- **THEN** it SHALL have the four required sections and a Design / Visuals section that holds the design block
