# Spec Delta

## MODIFIED Requirements

### Requirement: Plan saves a copy of each design artboard
After a confirmed slice is written and read back, and before verify runs, plan SHALL save each artboard that a `Design` line of the slice's `tasks.md` names into `<slice folder>/designs/`, one file per artboard stem, read through the link the design checker resolves.

#### Scenario: Copies saved after the write
- **WHEN** the user confirms a slice whose tasks name four distinct artboards of a resolved canvas
- **THEN** after the read-back plan saves four `<stem>.html` files and one `design-system.css` in `<slice folder>/designs/`, and names them in its reply

#### Scenario: Nothing saved before the yes
- **WHEN** the user has not confirmed the slice
- **THEN** `<slice folder>/designs/` holds no new file

#### Scenario: No design system stylesheet
- **WHEN** the canvas names no design system whose stylesheet can be read, and the session has the `Artifact` tool
- **THEN** plan saves each board as read, `<stem>.dc.html`, and says the copies are for reading only

#### Scenario: Canvas unresolved on this machine
- **WHEN** a `Design` line names a canvas that is unresolved on this machine
- **THEN** plan saves no copy of its artboards, says once which artboards have no copy and that apply and validate will need the canvas for them, and carries on

#### Scenario: Slice redrawn
- **WHEN** plan rewrites a slice whose `designs/` folder holds a copy for a stem that no `Design` line names any more
- **THEN** plan removes that copy, keeps `design-system.css`, saves the copies of the current `Design` lines afresh, and leaves every other file of the slice folder as it is

## ADDED Requirements

### Requirement: Plan bundles each saved board into the design copies
Plan SHALL bundle each board with the canvas's design system stylesheet through its artboard bundle script. The copies SHALL be the design that apply and validate build and check against, so the canvas can change afterwards.

#### Scenario: Board bundled with the stylesheet
- **WHEN** plan saves the copy of a board whose canvas names a readable design system
- **THEN** the copy links `./design-system.css` and opens on its own, and a later change to the canvas does not change it

### Requirement: Plan reads a design board with either tool set
Plan SHALL read a design board with the `Artifact` tool, whose `out_dir` puts the file on disk for the bundle script. In a session with only `mcp__claude-artifacts__read_file`, which saves no file, and with no write tool, it SHALL save no copy and say so plainly.

#### Scenario: Replacement tools only
- **WHEN** the session has `mcp__claude-artifacts__read_file` and no `Artifact` tool
- **THEN** plan saves no copy, raw or bundled, says so plainly once, and carries on, and verify reports each artboard with no copy

#### Scenario: Neither tool
- **WHEN** the session has neither the `Artifact` tool nor `mcp__claude-artifacts__read_file`
- **THEN** plan says once that it cannot read a board, saves no copy and carries on, and still reads the story index from the file and writes the `Design` lines
