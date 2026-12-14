# Spec Delta

## ADDED Requirements

### Requirement: Artboards are exported as standalone files
For a feature or task issue whose conversation holds a design, the command SHALL save each named artboard and the canvas's design system stylesheet through the conversation's link, and run the plan skill's artboard bundle script on them into `.scratch/<name>-design/`. Each `<stem>.html` SHALL open in a browser with no claude.ai session and look as it does on the canvas, because a raw board loads files that exist only on claude.ai.

#### Scenario: Links between exported boards
- **WHEN** an exported board links to another exported board
- **THEN** the link SHALL open that board's `.html` file in the same folder

#### Scenario: Two artboards exported
- **WHEN** the conversation names a desktop and a phone artboard of one canvas
- **THEN** `.scratch/<name>-design/` SHALL hold one HTML file for each and one `design-system.css`, and each HTML file SHALL open on its own in a browser

#### Scenario: An artboard cannot be exported
- **WHEN** an artboard fails to open, the canvas names no design system whose stylesheet can be read, or the bundle script fails
- **THEN** the command SHALL name the artboard and the reason, SHALL NOT present a draft, and SHALL end its turn

#### Scenario: Plan skill not installed
- **WHEN** the plan skill's bundle script is in neither the user's nor the project's skills folder
- **THEN** the command SHALL say the plan skill is not installed, name the installer, write no design file, and end its turn

#### Scenario: Scratch folder not ignored
- **WHEN** git does not ignore `.scratch/` in the repository
- **THEN** the command SHALL write no design file, SHALL say that `.scratch/` must be git-ignored first, and SHALL end its turn

### Requirement: Exported files are zipped for attaching
The command SHALL zip the exported files into `.scratch/<name>-design.zip`, with the files at the top level of the zip. `<name>` SHALL be a lowercase slug of the issue's scope or subject. At confirmation the command SHALL give the zip's full path and say that the user attaches it to the issue after it is created, because the host's CLI cannot attach a file.

#### Scenario: Zip ready at confirmation
- **WHEN** the draft with a design block is presented
- **THEN** the reply SHALL give the zip's full path and the list of files in it

#### Scenario: Attach after creating
- **WHEN** the issue has been created
- **THEN** the report SHALL tell the user to drag the zip into the issue, and the command SHALL NOT try to upload it

### Requirement: Exported files are scanned for secrets
Before presenting a draft with a design block, the command SHALL scan the text of every exported file for secrets and credentials, as it scans the body, because the files become an attachment that anyone who can read the issue can download. A hit SHALL block the draft and name the file and the line.

#### Scenario: Token in an artboard
- **WHEN** an exported artboard holds an API token in sample text
- **THEN** the command SHALL NOT present the draft and SHALL name the file and the line

## MODIFIED Requirements

### Requirement: No repository file is modified
The command SHALL NOT create, modify, rename or delete any tracked file in the repository, whatever its type, including code, Markdown, specifications and configuration. It SHALL write only the temporary file holding the issue body, outside the repository, and, for an issue with a design block, the exported artboards and their zip under the git-ignored `.scratch/` folder.

#### Scenario: Markdown file in the repository
- **WHEN** the issue concerns a Markdown or specification file in the repository
- **THEN** the command SHALL leave that file as it is

#### Scenario: Only the body file is written
- **WHEN** the command creates an issue with no design block
- **THEN** the only file it wrote SHALL be the temporary body file outside the repository

#### Scenario: Design files stay in the scratch folder
- **WHEN** the command creates an issue with a design block
- **THEN** every file it wrote besides the body file SHALL be under `.scratch/`, and `git status` SHALL show no change

### Requirement: Design block names the artifact, page and artboard
When the conversation holds a design on a claude.ai design canvas, the command SHALL write a design block in the Design / Visuals section of a feature or task issue. The block SHALL name the zip and carry the date the issue is written, then list for each artboard its page, its exported file name and the element that changed on it. It SHALL NOT name the canvas as the place to read the design.

#### Scenario: Boards edited in place
- **WHEN** the design added a card to two existing boards of one artifact
- **THEN** the block SHALL name the zip once and list each board with its page, its file name and the card that is new on it

#### Scenario: No design
- **WHEN** the conversation holds no design
- **THEN** the issue SHALL have no design block and no Design / Visuals heading

#### Scenario: Bug issue
- **WHEN** the issue is a bug
- **THEN** the command SHALL NOT add a design block

### Requirement: Artboards are the source of truth
The design block SHALL tell the reader to download the zip and unzip it into `.scratch/<name>-design/` before writing code. It SHALL say that the files are the source of truth, to be built from by reusing their markup where it fits the codebase or translating it into the codebase's own components, that a difference from the issue text follows the file and is reported, and that a file which cannot be built as drawn is built the nearest buildable way with the deviation recorded.

#### Scenario: Statement present
- **WHEN** a design block is written
- **THEN** it SHALL contain the download-and-unzip step with the folder, the build-from-the-files statement, and both the "report the difference" and the "record the deviation" parts

### Requirement: Design names come from the conversation only
The command SHALL take the canvas link, page names, artboard labels, file names and changed elements from the user's words and the conversation, and SHALL NOT invent a name or open a canvas the conversation does not link. It SHALL open the linked canvas only to export the named artboards. When a design is mentioned and any of these is missing, it SHALL ask for the missing items in its one numbered list, with a proposed value where the conversation supports one, and end its turn.

#### Scenario: Names in the conversation
- **WHEN** the conversation holds the canvas link, the pages and the board file names
- **THEN** the command SHALL export those boards, use the names in the block and ask nothing about the design

#### Scenario: A file name is missing
- **WHEN** the user mentions a design and the conversation gives a board's label but not its file name
- **THEN** the command SHALL ask for the file name in its numbered list and create nothing

#### Scenario: No canvas link
- **WHEN** the conversation names a design but holds no link to its canvas
- **THEN** the command SHALL ask for the link in its numbered list and export nothing

#### Scenario: Nothing is invented
- **WHEN** the conversation names the artifact but no page
- **THEN** the block SHALL NOT contain a page name the conversation did not give

### Requirement: No artifact link in the issue
The title and body of an issue SHALL NOT contain a claude.ai artifact link. A link in the user's text or in the conversation SHALL NOT be copied into the draft, and the command SHALL say at confirmation that it left the link out and pointed to the attached files instead.

#### Scenario: Link in the conversation
- **WHEN** the design was shared in the conversation as a link
- **THEN** the draft SHALL name the zip and its files and contain no link, and the presentation SHALL say the link was left out

### Requirement: One acceptance criterion per artboard and one for interactions
For an issue with a design block, the acceptance criteria of a feature, or the Definition of Done of a task, SHALL include one criterion per exported file that says the page matches the file at its width (1440 px for a desktop artboard, 390 x 844 for a phone artboard) in each state the conversation names for it, and one criterion for the interactions the files show.

#### Scenario: Two boards, three states
- **WHEN** a desktop board and a phone board each show three states
- **THEN** the criteria SHALL name each file with its width and its three states

#### Scenario: States not named
- **WHEN** the conversation names no states for a board
- **THEN** its criterion SHALL read "in each state the file shows" and SHALL NOT list states

#### Scenario: No interaction named
- **WHEN** the conversation names no interaction
- **THEN** the issue SHALL NOT carry an interactions criterion

### Requirement: Design block ends with a how-to-check line
The design block SHALL end with two lines. The first SHALL tell the next session to run the `ui-reviewer` agent against the files in `.scratch/<name>-design/` before it calls the change done, naming that agent and no skill. The second SHALL say to delete that folder once the change is merged, because the code is then the source of truth.

#### Scenario: Line present
- **WHEN** a design block is written
- **THEN** it SHALL end with the `ui-reviewer` line naming the folder, then the line to delete the folder after the merge
