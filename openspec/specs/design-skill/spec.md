# design-skill Specification

## Purpose
The `jois-design` skill designs screens on the user's pages canvas in a repo that does not use the story-to-code flow. It remembers the design system and the canvas so the user never has to point Claude at them again, and it hands its result to `/jois-git:write-issue`.

## Requirements

### Requirement: The toolkit ships the jois-design skill
The toolkit SHALL hold the skill as `toolkit/skills/jois-design/`, with a `SKILL.md` carrying `name`, `description`, `metadata.version` and `metadata.last_updated`. Its description SHALL say to use it to design, mock up or redesign screens in a repo without a story backlog, and to use `jois-story-design` for accepted stories.

#### Scenario: Toolkit check
- **WHEN** `check_toolkit.py` runs
- **THEN** it passes with `jois-design` listed among the skills

### Requirement: The design input comes from the conversation
The skill SHALL design from the user's request and the conversation: the screens, states, flows and copy they describe, and an issue or OpenSpec change they name. It SHALL read the repo's existing screens and tokens when the current folder holds code. It SHALL NOT read a story backlog as input; when the current folder has a `.plans` folder with a backlog, it SHALL say that `jois-story-design` designs accepted stories, and carry on only when the user asks.

#### Scenario: Story repo
- **WHEN** the skill starts in a folder whose `.plans` holds a backlog
- **THEN** it names `jois-story-design` as the skill for stories, and draws nothing until the user says to go on

### Requirement: The root designs.json remembers the design system and canvas
The skill SHALL record in a `designs.json` at the project root, through its writer script, each canvas name with its title and the path of its FigCraft file, relative to the project root for a file inside the project and the full path otherwise, with one marked as the pages canvas, and whether that file holds the design system. It SHALL use the same format as a backlog's `designs.json`, without designed scopes. It SHALL read the file back after each write.

#### Scenario: Second run
- **WHEN** the skill runs again in a repo whose `designs.json` names a FigCraft file that exists
- **THEN** it asks no question about the file or the design system and uses both

#### Scenario: File in the designs folder
- **WHEN** the writer gets the full path of an existing FigCraft file outside the project
- **THEN** it records the full path

#### Scenario: Not a FigCraft file
- **WHEN** the writer gets a path that does not end in `.figcraft`
- **THEN** it refuses and writes nothing

### Requirement: The design system and canvas are found once
When the root `designs.json` names no FigCraft file, the skill SHALL ask once which to use before drawing: a FigCraft file found in the project's designs folder, or a new one there, proposed as `app-pages.figcraft`. When `designs.json` still holds a claude.ai canvas, the skill SHALL offer to convert it first and SHALL draw nothing on it. The design system SHALL be the page `Design system` of the file; without one the skill SHALL use the project's own tokens.

#### Scenario: No design system marked default
- **WHEN** the chosen file has no page `Design system`
- **THEN** the skill uses the project's own tokens and says so

#### Scenario: Old claude.ai canvas
- **WHEN** `designs.json` holds only a claude.ai canvas
- **THEN** the skill names `jois-figcraft-convert`, and starts a new file only when the user declines

### Requirement: The skill keeps designs.json git-ignored
Before the first write to a `designs.json`, the skill SHALL check whether git ignores it. When git does not, the skill SHALL add a line that ignores exactly that file to the project's `.gitignore`, creating `.gitignore` when it is missing, and SHALL say so in its report. When git already tracks the file, the skill SHALL write nothing and stop, naming `git rm --cached designs.json` for the user to run. Outside a git repository the check SHALL be skipped.

#### Scenario: Line missing
- **WHEN** the repo's `.gitignore` does not ignore `designs.json`
- **THEN** the skill appends `/designs.json`, `git check-ignore designs.json` then succeeds, and the report names the added line

#### Scenario: File already tracked
- **WHEN** git tracks `designs.json`
- **THEN** the skill writes nothing, names `git rm --cached designs.json`, and stops

### Requirement: The pointer writer refuses an unignored file
The writer script SHALL refuse to write a `designs.json` that git does not ignore inside a git repository, and SHALL name the line to add. A refused write SHALL write nothing.

#### Scenario: Write without the line
- **WHEN** the writer is called and git does not ignore the target
- **THEN** it exits non-zero, names the missing `.gitignore` line, and the file is unchanged

### Requirement: The skill runs the shared design loop
The skill SHALL run the shared design loop with a brief built from the request, the design system and the FigCraft file, and SHALL end with the loop's change list. A full run needs the FigCraft tools and a user who can answer; without either the skill SHALL say so and draw nothing.

#### Scenario: Headless session
- **WHEN** the skill runs where no FigCraft tools are available
- **THEN** it says how to connect FigCraft and draws nothing

### Requirement: The report hands over to write-issue
The final report SHALL name the FigCraft file, the pages and the artboard names of the run in the form `/jois-git:write-issue` reads from the conversation, and SHALL end with one line naming `/jois-git:write-issue` as the next step. It SHALL NOT print that line at an early stop.

#### Scenario: Finished run
- **WHEN** a run saves its drawing and its review ends
- **THEN** the last line of the reply names `/jois-git:write-issue` as the next step, and the report above it names the file, pages and artboards

### Requirement: The jois-design skill runs the checkpoint and can read canvas comments
The `jois-design` `SKILL.md` SHALL list in `allowed-tools` the FigCraft tools it needs to read comments and check the connection, and its `description` SHALL say that the loop stops for the user to look and correct before the review rounds, then runs up to 3 rounds, then asks one question about deletions.

#### Scenario: Description names the checkpoint
- **WHEN** `test_design_skill.py` reads the description
- **THEN** it asserts that the description names the user checkpoint (`check_toolkit.py` never reads descriptions)

#### Scenario: Comments tool allowed
- **WHEN** the skill's frontmatter is read
- **THEN** `allowed-tools` includes the FigCraft tool that reads comments and no claude.ai canvas tool
