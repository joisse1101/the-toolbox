# Spec Delta

## ADDED Requirements

### Requirement: The viewer is named Toolbox
The home page, the Not Found page and the browser title of both SHALL read "Toolbox".

#### Scenario: Home title
- **WHEN** the user opens `/`
- **THEN** the page heading and the browser title read "Toolbox"

#### Scenario: Return from a tool
- **WHEN** the user goes from a tool back to the home page
- **THEN** the browser title reads "Toolbox"

### Requirement: The Document editor has one address
The viewer SHALL show the Document editor at `/docs-editor`. Its Documents and Settings tabs SHALL share that path, and the open report SHALL be named in the address's query.

#### Scenario: Open from the home page
- **WHEN** the user chooses the Document editor card on the home page
- **THEN** the address becomes `/docs-editor` and the Documents tab is shown

#### Scenario: Unknown address below the tool
- **WHEN** the user opens `/docs-editor/nonsense`
- **THEN** the Not Found page is shown with a link to `/`

## MODIFIED Requirements

### Requirement: Each tool and tab has an address
The viewer SHALL show its home page at `/`, its backlog tool at `/backlog` and its Document editor at `/docs-editor`. Each backlog tab SHALL have the address `/backlog/<tab>`, where `<tab>` is `editor`, `stories`, `graph`, `proposed`, `lexicon`, `review` or `settings`. `/backlog` SHALL show the Editor tab and change the address to `/backlog/editor`.

#### Scenario: Open a tab by address
- **WHEN** the user opens `/backlog/graph` with a backlog open
- **THEN** the Graph tab is shown and selected

#### Scenario: Tool address without a tab
- **WHEN** the user opens `/backlog`
- **THEN** the Editor tab is shown and the address becomes `/backlog/editor`

#### Scenario: Home lists the tools
- **WHEN** the user opens `/`
- **THEN** the home page lists the backlog tool and the Document editor, and choosing one opens `/backlog` or `/docs-editor`
