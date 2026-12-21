# Spec Delta

## MODIFIED Requirements

### Requirement: Artboards are exported as standalone files
For a feature or task issue whose conversation holds a design, the command SHALL save each named artboard and the canvas's design system stylesheet through the conversation's link, and run the plan skill's artboard bundle script on them into `.scratch/<name>-design/`.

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

## ADDED Requirements

### Requirement: Exported boards open on their own
Each `<stem>.html` SHALL open in a browser with no claude.ai session and look as it does on the canvas, because a raw board loads files that exist only on claude.ai. The bundle script SHALL report every distinct `/_blob/` stylesheet link a board holds and every script tag other than the canvas's own, and SHALL scan each bundled file for a reference that only claude.ai can serve.

#### Scenario: Foreign stylesheet in a board
- **WHEN** a board holds a second `/_blob/` stylesheet link
- **THEN** the script reports that link and the board

### Requirement: Artboards are read with either tool set
The command SHALL read each board, `project/canvas.json` and the design system's `bundle.css` with the `Artifact` tool or, in a session with no tool of that name, with `mcp__claude-artifacts__read_file`, and SHALL save the text of a `read_file` read with `Write` under `.scratch/<name>-design/raw/`.

#### Scenario: Replacement tools only
- **WHEN** the session has `mcp__claude-artifacts__read_file` and no `Artifact` tool
- **THEN** the command SHALL read each board, `project/canvas.json` and `bundle.css` with `read_file`, SHALL save each as a file under `.scratch/<name>-design/raw/` with `Write` without the wrapper tag that `read_file` adds around the text, and SHALL run the bundle script on those files as usual

#### Scenario: Neither tool
- **WHEN** the session has neither the `Artifact` tool nor `mcp__claude-artifacts__read_file`
- **THEN** the command SHALL name the artboards, say that the session cannot open a canvas link, SHALL NOT present a draft, and SHALL end its turn
