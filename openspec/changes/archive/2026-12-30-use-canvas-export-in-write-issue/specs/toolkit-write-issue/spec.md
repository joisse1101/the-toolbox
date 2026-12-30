# Spec Delta

## ADDED Requirements

### Requirement: The design files of an issue come from the canvas export
For a feature or task issue whose conversation holds a design, the command SHALL pack the named artboards from the canvas's "Entire project" export into `.scratch/<name>-design/` with the plan skill's export script. It SHALL NOT claim that it can run the claude.ai export itself.

#### Scenario: Two artboards
- **WHEN** the conversation names a desktop and a phone artboard of one canvas and the export is held
- **THEN** `.scratch/<name>-design/` SHALL hold the two screens, the files they load, the runtime and the record, and no other screen of the canvas

#### Scenario: Plan skill not installed or too old
- **WHEN** the export script is in neither the user's nor the project's skills folder
- **THEN** the command SHALL say that the plan skill is missing or older, name the installer, write no design file, and end its turn

#### Scenario: Scratch folder not ignored
- **WHEN** git does not ignore `.scratch/` in the repository
- **THEN** the command SHALL write no design file, SHALL say that `.scratch/` must be git-ignored first, and SHALL end its turn

### Requirement: The command asks for an export only when it needs one
When no current export of the canvas is held, the command SHALL give the canvas link, the steps (reload the canvas, then Share > Export > Entire project) and the full path of the folder under `.scratch/` to save it in, present no draft and end its turn. It SHALL reuse a held export when the export script says that the named artboards are unchanged.

#### Scenario: No export held
- **WHEN** the design's canvas has no zip in its export folder
- **THEN** the command SHALL make the folder, give the link, the steps and the path, and end its turn

#### Scenario: The user gives another path
- **WHEN** the user replies with the full path of a zip that lies elsewhere
- **THEN** the command SHALL read that zip where it is

#### Scenario: Not a usable zip
- **WHEN** the file does not exist, is not a zip, or is another kind of export
- **THEN** the command SHALL say so, write nothing, and ask again

#### Scenario: Export still current
- **WHEN** planning saved an export of the same canvas in this worktree and the named artboards are unchanged
- **THEN** the command SHALL use it and ask for nothing

#### Scenario: No tool that lists the canvas's files
- **WHEN** the session cannot list the canvas's files and an export is held
- **THEN** the command SHALL ask whether the canvas changed since that export

### Requirement: A problem of a screen is shown before the draft
When the script reports a screen as incomplete or not checked, the command SHALL name the screen and the problem in plain words, SHALL ask the user to choose between a new export and continuing, and SHALL end its turn. A screen refused for a private link, or not in the export, SHALL stop the draft without the choice to continue.

#### Scenario: Component does not draw
- **WHEN** `mock-list.dc.html` is recorded as not drawing `Mock.Button`
- **THEN** the command SHALL name the file and its buttons, and offer the two choices

#### Scenario: Private link
- **WHEN** a named artboard was refused because it holds a claude.ai link
- **THEN** the command SHALL name the artboard, say that the link must be removed on the canvas and a new export made, and present no draft

#### Scenario: Harmless references
- **WHEN** the screens hold a web font, a `mailto:` link and a link to `/settings`, and each screen is complete
- **THEN** the command SHALL go on to the zip and the draft

### Requirement: The issue names its incomplete screens
When the user continued with a problem, the design block SHALL name each incomplete screen and say in plain words what it misses, and the acceptance criterion of that screen SHALL leave out the missing part. A choice to continue SHALL cover only the problems it named, and SHALL NOT count as the confirmation word that creates the issue.

#### Scenario: Missing components
- **WHEN** `mock-list.dc.html` was kept although its buttons do not draw
- **THEN** the design block SHALL say so, and its criterion SHALL exclude the buttons

#### Scenario: Complete screens
- **WHEN** every screen is complete
- **THEN** the design block SHALL hold no line about incomplete screens

#### Scenario: Another board added
- **WHEN** the user chose to continue, then asks for one more board, and that board has a problem
- **THEN** the command SHALL ask again for the new problem

### Requirement: The issue says how to open the screens
The design block SHALL say that the screens fill in only when they are opened through a local web server, SHALL give one command that starts such a server in the unzipped folder, and SHALL say that the files stay in their folders.

#### Scenario: Statement present
- **WHEN** a design block is written
- **THEN** it SHALL contain the command and the reason beside the download-and-unzip step

### Requirement: Each canvas of an issue has its own zip
When the issue names screens of more than one canvas, the command SHALL pack each canvas into its own folder and SHALL write one zip for each, `.scratch/<name>-design-<canvas>.zip`.

#### Scenario: Two canvases
- **WHEN** the issue names screens of the canvases `mock-a` and `mock-b`
- **THEN** the command SHALL write one zip for each, and the design block SHALL name both

## MODIFIED Requirements

### Requirement: Exported files are zipped for attaching
The command SHALL zip the exported files into `.scratch/<name>-design.zip`, with the screens at the top level of the zip and each shared file in its folder. `<name>` SHALL be a lowercase slug of the issue's scope or subject, with a number added when an earlier run used it. At confirmation the command SHALL give the zip's full path and say that the user attaches it to the issue after it is created, because the host's CLI cannot attach a file.

#### Scenario: Zip ready at confirmation
- **WHEN** the draft with a design block is presented
- **THEN** the reply SHALL give the zip's full path and the list of files in it

#### Scenario: Attach after creating
- **WHEN** the issue has been created
- **THEN** the report SHALL tell the user to drag the zip into the issue, and the command SHALL NOT try to upload it

### Requirement: Each export starts in a new folder
Each run of the command that packs a design SHALL write into a folder that did not exist before the run. It SHALL NOT scan or zip a file of an earlier run, and SHALL NOT delete or overwrite one.

#### Scenario: Stylesheet changed on the canvas
- **WHEN** an earlier run packed `app/tokens.css` and the canvas now holds another version of it
- **THEN** a new run for the same subject SHALL ask for a new export and pack the new version

#### Scenario: Earlier run with another board
- **WHEN** an earlier run for the same subject exported a board that this issue does not name
- **THEN** the new zip SHALL NOT hold that board

#### Scenario: Change request in the same run
- **WHEN** the user asks for one more board before the issue is created
- **THEN** the command SHALL go on in the folder of this run

## REMOVED Requirements

### Requirement: Artboards are exported as standalone files
**Reason**: Rebuilding the screens lost their components and values.
**Migration**: "The design files of an issue come from the canvas export".

### Requirement: A leftover claude.ai reference stops the export
**Reason**: The text scan flagged harmless links and missed empty screens.
**Migration**: "A problem of a screen is shown before the draft".

### Requirement: A canvas export zip can replace the bundling
**Reason**: The export is now the only way.
**Migration**: "The command asks for an export only when it needs one".

### Requirement: Exported boards open on their own
**Reason**: The screens keep their runtime and need a local web server.
**Migration**: "The issue says how to open the screens" and the browser check of `canvas-export`.

### Requirement: Artboards are read with either tool set
**Reason**: The command downloads no board.
**Migration**: "The command asks for an export only when it needs one", which works without either tool set.

### Requirement: Notes are shown with the draft
**Reason**: The export script reports no harmless reference.
**Migration**: None. The secret scan still covers every file of the zip.

### Requirement: The user can continue with incomplete files
**Reason**: Replaced by a choice that rests on the browser check.
**Migration**: "A problem of a screen is shown before the draft".

### Requirement: The issue names its incomplete files
**Reason**: It described the leftovers of the removed script.
**Migration**: "The issue names its incomplete screens".

### Requirement: The export includes the canvas files a board links
**Reason**: The export holds every file of the canvas.
**Migration**: "The export script packs the named screens" of `canvas-export`.
