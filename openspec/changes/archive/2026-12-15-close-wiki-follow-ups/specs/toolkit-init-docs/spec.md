## MODIFIED Requirements

### Requirement: Re-run moves a routing table out of the block
When a re-run finds a table between the `CLAUDE.md` routing markers, the command SHALL propose, as one diff with one question, a file that keeps every row and every hand-written line. A yes SHALL write it and report `replaced`. A no SHALL leave the file as it is and report `skipped (declined)`.

#### Scenario: Table moved below the block
- **WHEN** the block holds a table with rows the project added and no routing table sits outside the markers
- **THEN** the diff SHALL move the whole table, word for word, to directly below the end marker and leave only the heading and bullets between the markers

#### Scenario: Hand text above the heading kept
- **WHEN** the block holds hand-written lines between the begin marker and the `## Where the docs are` heading
- **THEN** the diff SHALL move those lines, word for word, to directly above the begin marker

#### Scenario: Other hand lines in the block kept above it
- **WHEN** the block holds a hand-written line that the template does not hold, such as a project's own bullet below the heading
- **THEN** the diff SHALL move that line, word for word, to directly above the begin marker, after any hand lines from above the heading, and the question SHALL name it, because a re-run replaces every line between the markers

#### Scenario: Rows merged into the table outside
- **WHEN** a table outside the markers already has a row that links a page under a `wiki/` folder, and the block holds a table too
- **THEN** the diff SHALL append to the outside table each row of the inside table whose links that table lacks, in the outside table's column style, and SHALL remove the inside table

#### Scenario: Migration declined
- **WHEN** the user answers no to the migration
- **THEN** `CLAUDE.md` SHALL be unchanged and the report SHALL show `CLAUDE.md routing: skipped (declined)`

#### Scenario: Declined migration still passes the check
- **WHEN** the migration was declined and every topic folder has a row in the table inside the markers
- **THEN** the shipped checker SHALL report no routing problem
