# Spec Delta

## MODIFIED Requirements

### Requirement: Exported files are zipped for attaching
The command SHALL zip the exported files into `.scratch/<name>-design.zip`, with the files at the top level of the zip. `<name>` SHALL be a lowercase slug of the issue's scope or subject, with a number added when an earlier run used it. At confirmation the command SHALL give the zip's full path and say that the user attaches it to the issue after it is created, because the host's CLI cannot attach a file.

#### Scenario: Zip ready at confirmation
- **WHEN** the draft with a design block is presented
- **THEN** the reply SHALL give the zip's full path and the list of files in it

#### Scenario: Attach after creating
- **WHEN** the issue has been created
- **THEN** the report SHALL tell the user to drag the zip into the issue, and the command SHALL NOT try to upload it

### Requirement: A canvas export zip can replace the bundling
When an export stops on a leftover, one of the two choices SHALL be that the user exports the canvas with Share > Export in claude.ai and gives the zip's path. Given it, the command SHALL unzip it into a new folder of its own, write no other file, run the same leftover and secret scans on its HTML files, and go on to the zip and the draft as after bundling. It SHALL NOT claim that it can run the claude.ai export itself.

#### Scenario: The user gives a zip
- **WHEN** the user replies with the path of a canvas export zip
- **THEN** the command SHALL unzip it into a new folder under `.scratch/`, scan its HTML files, and present the draft when no leftover reference or secret is found

#### Scenario: Clean zip after a flagged export
- **WHEN** the first export left flagged files in `.scratch/<name>-design/` and the given zip holds no leftover
- **THEN** the command SHALL scan and zip only the files of the given zip, and present the draft

#### Scenario: The zip path is not a readable zip
- **WHEN** the path does not exist or the file is not a zip
- **THEN** the command SHALL say so, write nothing, and ask again

#### Scenario: The zip still holds a leftover reference
- **WHEN** a file in the given zip holds a reference that fails the scan
- **THEN** the command SHALL name the file and the reference, SHALL NOT present a draft, and SHALL offer the same two choices again

## ADDED Requirements

### Requirement: Each export starts in a new folder
Each run of the command that exports a design SHALL save the boards, the stylesheet and the canvas files into a folder that did not exist before the run. It SHALL NOT bundle, scan or zip a file of an earlier run, and SHALL NOT delete or overwrite one.

#### Scenario: Stylesheet changed on the canvas
- **WHEN** an earlier run saved `app/tokens.css` and the canvas now holds another version of it
- **THEN** a new run for the same subject SHALL fetch the file again and export the new version

#### Scenario: Earlier run with another board
- **WHEN** an earlier run for the same subject exported a board that this issue does not name
- **THEN** the new zip SHALL NOT hold that board

#### Scenario: Change request in the same run
- **WHEN** the user asks for one more board before the issue is created
- **THEN** the command SHALL go on in the folder of this run
