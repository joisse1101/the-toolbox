# Spec Delta

## MODIFIED Requirements

### Requirement: Brief names the artboards and the way to reach each state
The agent SHALL work only from its brief. The brief SHALL carry, for each artboard, the page, the label or file name and what changed on it, plus the path of a saved copy or a resolved link, the command to start the app, a free port, the states to check with the mock data that reaches each, and the interactions to test. The artifact name MAY be left out when the brief gives a saved copy.

#### Scenario: Complete brief
- **WHEN** the brief holds every part
- **THEN** the agent SHALL check each artboard in its order and each state listed for it

#### Scenario: Files from an issue
- **WHEN** the brief lists the files of an issue's design zip, unzipped under `.scratch/<name>-design/`, with no artifact name and no link
- **THEN** the agent SHALL treat the brief as complete and check each file

#### Scenario: Missing part
- **WHEN** the brief gives an artboard neither a link nor a saved copy, or no way to reach a listed state
- **THEN** the agent SHALL report that artboard or state as `could not check` with the missing part named and SHALL NOT guess it

### Requirement: Artboards read from a saved copy or a link
The agent SHALL read each artboard in the form its brief gives: a saved copy under `.scratch/` or in a slice's `designs/` folder, read with `Read`, or a link, opened with the `Artifact` tool (`action: read`, `path: project/<file>`), saving any read only under `.scratch/artifacts/`. When the brief gives both, the agent SHALL read the copy. A link that fails to open, or a link in a session with no `Artifact` tool, SHALL make that artboard `could not check` with the reason, and the agent SHALL NOT guess the design.

#### Scenario: Link fails to open
- **WHEN** the link of an artboard does not open
- **THEN** that artboard SHALL be reported `could not check` with the reason and no verdict SHALL be given from memory

#### Scenario: Saved copy without the Artifact tool
- **WHEN** the brief gives a saved copy and the session has no `Artifact` tool
- **THEN** the agent SHALL read the copy with `Read` and check the artboard as usual

#### Scenario: Copy and link both given
- **WHEN** the brief gives an artboard both a saved copy and a link
- **THEN** the agent SHALL read the copy and SHALL NOT open the link

#### Scenario: Link only, no Artifact tool
- **WHEN** the brief gives only a link and the session has no `Artifact` tool
- **THEN** that artboard SHALL be reported `could not check` with the reason that the tool is missing

#### Scenario: Read saved outside the repo files
- **WHEN** the agent saves an artboard it read
- **THEN** the file SHALL be under `.scratch/artifacts/` and `git status` SHALL show no new tracked file
