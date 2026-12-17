## MODIFIED Requirements

### Requirement: Artboards are exported as standalone files
For a feature or task issue whose conversation holds a design, the command SHALL save each named artboard and the canvas's design system stylesheet through the conversation's link, and run the plan skill's artboard bundle script on them into `.scratch/<name>-design/`. Each `<stem>.html` SHALL open in a browser with no claude.ai session and look as it does on the canvas, because a raw board loads files that exist only on claude.ai. The bundle script SHALL report every distinct `/_blob/` stylesheet link a board holds and every script tag other than the canvas's own, and SHALL scan each bundled file for a reference that only claude.ai can serve.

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

### Requirement: A leftover claude.ai reference stops the export
When the bundle script finds, in a bundled file, a `src` or `href` that is not a relative file of the output folder, an absolute URL on claude.ai, a `/_blob/` link, or a board that holds more than one distinct `/_blob/` stylesheet link, the command SHALL treat the export as failed. It SHALL name the board and the reference, SHALL NOT present a draft, and SHALL offer the manual export of the next requirement. The script SHALL exit with a code of its own for this case, and SHALL still write the files it bundled.

#### Scenario: A second stylesheet
- **WHEN** a board holds two `/_blob/` stylesheet links with different hashes
- **THEN** the script SHALL name both hashes, and the command SHALL stop and name the board

#### Scenario: A script other than the canvas's own
- **WHEN** a board loads a script such as `bundle.js` from a path other than `support.js`
- **THEN** the script SHALL name that script and the board, and the command SHALL stop

#### Scenario: A clean board
- **WHEN** a board holds one `/_blob/` link, no script besides `support.js` and the logic script, and no other claude.ai reference
- **THEN** the script SHALL report no leftover reference and exit as it does today

### Requirement: A canvas export zip can replace the bundling
When an export stops on a leftover reference, the command SHALL ask the user to export the canvas with Share > Export in claude.ai and to give the zip's path, and SHALL end its turn. Given that path, it SHALL unzip it into `.scratch/<name>-design/` with no other file written, SHALL run the same leftover scan and the same secret scan on the HTML files it finds, and SHALL then go on to the zip and the draft as it does after bundling. The command SHALL NOT claim that it can run the claude.ai export itself.

#### Scenario: The user gives a zip
- **WHEN** the user replies with the path of a canvas export zip
- **THEN** the command SHALL unzip it into `.scratch/<name>-design/`, scan its HTML files, and present the draft only when no leftover reference or secret is found

#### Scenario: The zip path is not a readable zip
- **WHEN** the path does not exist or the file is not a zip
- **THEN** the command SHALL say so, write nothing, and ask again

#### Scenario: The zip still holds a leftover reference
- **WHEN** a file in the given zip holds a reference that fails the scan
- **THEN** the command SHALL name the file and the reference and SHALL NOT present a draft
