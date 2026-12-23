# Spec Delta

## MODIFIED Requirements

### Requirement: Plan reads a design board with either tool set
Plan SHALL read a design board and the design system stylesheet with either the `Artifact` tool or the `mcp__claude-artifacts__*` tools, and SHALL save the design copies with either set. With the replacement tools it SHALL download the files where the tool allows, and otherwise write the text it read. A file it writes SHALL NOT hold the read tool's wrapper tag.

#### Scenario: Replacement tools only
- **WHEN** the session has the `mcp__claude-artifacts__*` tools and no `Artifact` tool, and a confirmed slice has `Design` lines on a resolved canvas with a readable design system
- **THEN** plan saves one `<stem>.html` per artboard and `design-system.css` in `<slice folder>/designs/`

#### Scenario: Download refused
- **WHEN** the replacement tool refuses to download a board or the stylesheet, or saves no file
- **THEN** plan reads its text, writes the file under `.scratch/artifacts/` without the wrapper tag, and saves the copy from that file

#### Scenario: A board cannot be read
- **WHEN** one artboard cannot be read by either way
- **THEN** plan saves the other copies, reports that artboard with the reason, and carries on

#### Scenario: Neither tool
- **WHEN** the session has neither the `Artifact` tool nor `mcp__claude-artifacts__read_file`
- **THEN** plan says once that it cannot read a board, saves no copy and carries on, and still reads the story index from the file and writes the `Design` lines

## ADDED Requirements

### Requirement: Plan names the design copies before and after
When the slice's tasks have `Design` lines, the reply that asks the yes/no SHALL name the artboards the yes will also copy into `designs/`. The final report of the run SHALL list each copy saved, and each artboard with no copy with its reason.

#### Scenario: Question names the copies
- **WHEN** plan is about to ask the yes/no for a slice whose tasks name four artboards
- **THEN** the reply before the question says that the yes also saves copies of those four artboards

#### Scenario: A copy is missing at the end
- **WHEN** a run ends with one artboard of the slice's `Design` lines not copied
- **THEN** the final report names that artboard and why it has no copy, beside the copies saved

#### Scenario: Slice with no design
- **WHEN** no task of the slice has a `Design` line
- **THEN** neither reply mentions design copies
