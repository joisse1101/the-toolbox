# Spec Delta

## MODIFIED Requirements

### Requirement: A leftover claude.ai reference stops the export
When the bundle script reports a leftover in a bundled file, the command SHALL name the board and the reference, SHALL NOT present a draft, SHALL ask the user to choose between continuing with the files as they are and giving a canvas export zip, and SHALL end its turn. The script SHALL exit with a code of its own for this case, and SHALL still write the files it bundled. A reference the script reports as a note SHALL NOT stop the export.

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

### Requirement: A canvas export zip can replace the bundling
When an export stops on a leftover, one of the two choices SHALL be that the user exports the canvas with Share > Export in claude.ai and gives the zip's path. Given it, the command SHALL unzip it into `.scratch/<name>-design/`, write no other file, run the same leftover and secret scans on its HTML files, and go on to the zip and the draft as after bundling. It SHALL NOT claim that it can run the claude.ai export itself.

#### Scenario: The user gives a zip
- **WHEN** the user replies with the path of a canvas export zip
- **THEN** the command SHALL unzip it into `.scratch/<name>-design/`, scan its HTML files, and present the draft when no leftover reference or secret is found

#### Scenario: The zip path is not a readable zip
- **WHEN** the path does not exist or the file is not a zip
- **THEN** the command SHALL say so, write nothing, and ask again

#### Scenario: The zip still holds a leftover reference
- **WHEN** a file in the given zip holds a reference that fails the scan
- **THEN** the command SHALL name the file and the reference, SHALL NOT present a draft, and SHALL offer the same two choices again

## ADDED Requirements

### Requirement: The user can continue with incomplete files
When the user chooses to continue after a leftover, the command SHALL zip the files as they are and go on to the secret scan and the draft. The choice SHALL cover only the leftovers it named, and SHALL NOT count as the confirmation word that creates the issue.

#### Scenario: The user continues
- **WHEN** the command named a missing script in `mock-list.html` and the user replies that it should continue
- **THEN** the command SHALL zip the bundled files, scan them for secrets and present the draft

#### Scenario: Secret in an incomplete file
- **WHEN** the user chose to continue and a file holds an API token
- **THEN** the command SHALL NOT present the draft and SHALL name the file and the line

#### Scenario: New leftover after a change
- **WHEN** the user chose to continue, then asks for one more board, and that board holds a leftover
- **THEN** the command SHALL ask again for the new leftover

### Requirement: The issue names its incomplete files
When the user continued with a leftover, the design block SHALL name each incomplete file and say in plain words what it misses, and the acceptance criterion of that file SHALL leave out the missing part. The issue SHALL NOT hold the claude.ai or `/_blob/` reference itself.

#### Scenario: Missing components
- **WHEN** `mock-list.html` was kept without the script that draws its buttons
- **THEN** the design block SHALL say that `mock-list.html` is incomplete because its buttons do not show, and its criterion SHALL exclude them

#### Scenario: Complete files
- **WHEN** no file has a leftover
- **THEN** the design block SHALL hold no line about incomplete files
