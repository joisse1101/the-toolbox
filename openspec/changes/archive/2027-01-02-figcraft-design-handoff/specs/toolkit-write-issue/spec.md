# Spec Delta

## MODIFIED Requirements

### Requirement: Design block names the artifact, page and artboard
When the conversation holds a design in a FigCraft file, the command SHALL write a design block in the Design / Visuals section of a feature or task issue. The block SHALL name the zip and carry the date the issue is written, then list for each artboard its page, its file names in the zip and the element that changed on it. It SHALL NOT name the FigCraft file as the place to read the design.

#### Scenario: Boards edited in place
- **WHEN** the design added a card to two existing boards of one file
- **THEN** the block SHALL name the zip once and list each board with its page, its file names and the card that is new on it

#### Scenario: No design
- **WHEN** the conversation holds no design
- **THEN** the issue SHALL have no design block and no Design / Visuals heading

#### Scenario: Bug issue
- **WHEN** the issue is a bug
- **THEN** the command SHALL NOT add a design block

### Requirement: Design names come from the conversation only
The command SHALL take the FigCraft file, page names, artboard names and changed elements from the user's words and the conversation, and SHALL NOT invent a name or open a file the conversation does not name. It SHALL open the file only to pack the named artboards. When a design is mentioned and any of these is missing, it SHALL ask for the missing items in its one numbered list, with a proposed value where the conversation supports one, and end its turn.

#### Scenario: Names in the conversation
- **WHEN** the conversation holds the file, the pages and the artboard names
- **THEN** the command SHALL pack those artboards, use the names in the block and ask nothing about the design

#### Scenario: A file name is missing
- **WHEN** the user mentions a design and the conversation gives a board's label but not its name
- **THEN** the command SHALL ask for the name in its numbered list and create nothing

#### Scenario: No canvas link
- **WHEN** the conversation names a design but not its FigCraft file, and `designs.json` names none
- **THEN** the command SHALL ask for the file in its numbered list and pack nothing

#### Scenario: Nothing is invented
- **WHEN** the conversation names the file but no page
- **THEN** the block SHALL NOT contain a page name the conversation did not give

### Requirement: Each export starts in a new folder
Each run of the command that packs a design SHALL write into a folder that did not exist before the run. It SHALL NOT scan or zip a file of an earlier run, and SHALL NOT delete or overwrite one.

#### Scenario: Stylesheet changed on the canvas
- **WHEN** an earlier run packed a screen and the FigCraft file now holds another version of it
- **THEN** a new run for the same subject SHALL pack the new version

#### Scenario: Earlier run with another board
- **WHEN** an earlier run for the same subject packed a board that this issue does not name
- **THEN** the new zip SHALL NOT hold that board

#### Scenario: Change request in the same run
- **WHEN** the user asks for one more board before the issue is created
- **THEN** the command SHALL go on in the folder of this run

### Requirement: The design files of an issue come from the canvas export
For a feature or task issue whose conversation holds a design, the command SHALL pack the named artboards from the FigCraft file into `.scratch/<name>-design/` with the screen pack script. It SHALL ask the user for no export.

#### Scenario: Two artboards
- **WHEN** the conversation names a desktop and a phone artboard of one file
- **THEN** `.scratch/<name>-design/` SHALL hold the picture, page and structure of the two, the images they use and the record, and no other screen

#### Scenario: Plan skill not installed or too old
- **WHEN** the pack script is in neither the user's nor the project's skills folder
- **THEN** the command SHALL say that the skill is missing or older, name the installer, write no design file, and end its turn

#### Scenario: Scratch folder not ignored
- **WHEN** git does not ignore `.scratch/` in the repository
- **THEN** the command SHALL write no design file, SHALL say that `.scratch/` must be git-ignored first, and SHALL end its turn

#### Scenario: Design still on claude.ai
- **WHEN** the conversation holds only a claude.ai canvas
- **THEN** the command SHALL name `jois-figcraft-convert`, present no draft and end its turn

### Requirement: A problem of a screen is shown before the draft
When the script reports a screen as incomplete or not checked, the command SHALL name the screen and the problem in plain words, SHALL ask the user to choose between fixing it first and continuing, and SHALL end its turn. A screen left out for a private link, or not in the file, SHALL stop the draft without the choice to continue.

#### Scenario: Component does not draw
- **WHEN** `mock-list` is recorded as incomplete because of a missing font
- **THEN** the command SHALL name the screen and the font, and offer the two choices

#### Scenario: Private link
- **WHEN** a named artboard was left out because it holds a claude.ai address
- **THEN** the command SHALL name the artboard, say that the address must be removed in the FigCraft file, and present no draft

#### Scenario: Harmless references
- **WHEN** the screens hold a `mailto:` link and a link to `/settings`, and each screen is complete
- **THEN** the command SHALL go on to the zip and the draft

## REMOVED Requirements

### Requirement: The command asks for an export only when it needs one
**Reason**: The screens come from the FigCraft file on disk, so there is nothing to ask for.
**Migration**: Convert the claude.ai canvas with `jois-figcraft-convert`.
