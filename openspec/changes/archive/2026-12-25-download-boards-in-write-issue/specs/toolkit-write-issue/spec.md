# Spec Delta

## MODIFIED Requirements

### Requirement: Artboards are read with either tool set
The command SHALL read each board, `project/canvas.json` and the design system's `bundle.css` with the `Artifact` tool or, in a session with no tool of that name, with the `mcp__claude-artifacts__*` read tools, and SHALL save each under `.scratch/<name>-design/raw/`. With the replacement tools it SHALL download the files where the tool allows, and otherwise write the text it read with `Write`.

#### Scenario: Replacement tools only
- **WHEN** the session has the `mcp__claude-artifacts__*` read tools and no `Artifact` tool
- **THEN** the command SHALL download each board, `project/canvas.json` and `bundle.css`, SHALL copy each into `.scratch/<name>-design/raw/`, and SHALL run the bundle script on those files as usual

#### Scenario: Download refused
- **WHEN** the tool refuses to download a file, or saves none
- **THEN** the command SHALL read that file's text with `read_file`, and SHALL save it under `.scratch/<name>-design/raw/` with `Write` without the wrapper tag that `read_file` adds around the text

#### Scenario: Neither tool
- **WHEN** the session has neither the `Artifact` tool nor `mcp__claude-artifacts__read_file`
- **THEN** the command SHALL name the artboards, say that the session cannot open a canvas link, SHALL NOT present a draft, and SHALL end its turn
