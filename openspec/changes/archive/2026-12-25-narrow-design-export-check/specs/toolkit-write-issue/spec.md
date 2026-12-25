# Spec Delta

## MODIFIED Requirements

### Requirement: A leftover claude.ai reference stops the export
When the bundle script reports a leftover in a bundled file, the command SHALL treat the export as failed. It SHALL name the board and the reference, SHALL NOT present a draft, and SHALL offer the manual export of the next requirement. The script SHALL exit with a code of its own for this case, and SHALL still write the files it bundled. A reference the script reports as a note SHALL NOT stop the export.

#### Scenario: A second stylesheet
- **WHEN** a board holds two `/_blob/` stylesheet links with different hashes
- **THEN** the script SHALL name both hashes, and the command SHALL stop and name the board

#### Scenario: A script other than the canvas's own
- **WHEN** a board loads a script such as `bundle.js` from a path other than `support.js`
- **THEN** the script SHALL name that script and the board, and the command SHALL stop

#### Scenario: A clean board
- **WHEN** a board holds one `/_blob/` link, no script besides `support.js` and the logic script, and no other claude.ai reference
- **THEN** the script SHALL report no leftover reference and exit as it does today

#### Scenario: Only notes
- **WHEN** the boards hold a link to `/settings`, a `mailto:` link and a web font from a public address, and no leftover
- **THEN** the command SHALL go on to the zip and the draft

## ADDED Requirements

### Requirement: Notes are shown with the draft
When the bundle script reports notes, the command SHALL list each noted file and reference when it presents the draft, and SHALL say that they stay in the zip, because anyone who can read the issue can download it.

#### Scenario: Mail address in a board
- **WHEN** an exported board links to `mailto:alice@example.com`
- **THEN** the reply that presents the draft SHALL name the file and that link

#### Scenario: No notes
- **WHEN** the script reports no note
- **THEN** the reply SHALL say nothing about notes
