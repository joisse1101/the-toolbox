# Spec Delta

## ADDED Requirements

### Requirement: The bundle script tells a leftover from a note
The artboard bundle script SHALL report each reference that the output folder cannot serve as either a leftover or a note. A leftover SHALL be a claude.ai address, a `/_blob/` path, or a file the page loads that is not in the folder. A note SHALL be a link the reader follows, a file loaded from a public web address, or a reference that holds an unfilled hole. The script SHALL exit with code 3 only when it reports a leftover.

#### Scenario: Links the reader follows
- **WHEN** a board holds `<a href="/settings">`, `<a href="mailto:alice@example.com">` and `<a href="https://example.com/help">`, and nothing else of note
- **THEN** the script prints three notes and exits 0

#### Scenario: Web font
- **WHEN** a board loads a stylesheet from `https://fonts.example.com/css`
- **THEN** the script prints it as a note and exits 0

#### Scenario: Unfilled hole in a link
- **WHEN** a board holds `<a href="{{ r.href }}">`
- **THEN** the script prints it as a note and exits 0

#### Scenario: Link to claude.ai
- **WHEN** a board holds a link the reader follows to an address on claude.ai
- **THEN** the script prints it as a leftover and exits 3

#### Scenario: Missing file
- **WHEN** a board loads the stylesheet `app/tokens.css` or the image `/img/logo.png`, and the folder does not hold it
- **THEN** the script prints it as a leftover and exits 3

#### Scenario: Scan of a folder
- **WHEN** the script scans a folder in place whose files hold only notes
- **THEN** it prints the notes, writes nothing and exits 0

### Requirement: A copy with only notes is clean
Plan SHALL treat a design copy for which the bundle script reports only notes as clean: it SHALL commit the copy with the slice, and SHALL name the notes in its reply.

#### Scenario: Board with a menu link
- **WHEN** a board of the slice links to `/settings` and holds no leftover
- **THEN** plan stages its copy with the other plan files, does not mark it as flagged, and names the link in its reply
