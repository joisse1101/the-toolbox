# Spec Delta

## ADDED Requirements

### Requirement: Plan asks for the canvas export at the start
When the rows of the scope name artboards of a resolved canvas and no current export is held, plan SHALL ask for one before it dispatches the reader. It SHALL give the canvas link, the steps (reload the canvas, then Share > Export > Entire project) and the full path of a git-ignored folder under `.scratch/` that it has made, and SHALL wait for the answer.

#### Scenario: First slice of a canvas
- **WHEN** a scope has artboards on canvas `mock-pages` and `.scratch/canvas-exports/mock-pages/` holds no zip
- **THEN** plan makes that folder, gives the link, the steps and the folder's full path, asks whether the zip is saved, and dispatches no agent yet

#### Scenario: Zip saved
- **WHEN** the user answers that the zip is saved
- **THEN** plan takes the newest zip of that folder, records the canvas's fingerprints and packs the scope's artboards

#### Scenario: Zip not found or not usable
- **WHEN** the folder holds no zip, or one that is not an "Entire project" export
- **THEN** plan says what it found and asks again

#### Scenario: Two canvases
- **WHEN** the rows of the scope name artboards of two canvases
- **THEN** plan asks for both exports in one message, each with its own link and folder

#### Scenario: No design
- **WHEN** the scope has no design rows
- **THEN** plan asks for no export

### Requirement: Plan reuses an export whose screens have not changed
Plan SHALL ask the export script whether the held export is current for the scope's artboards, from a new file list of the canvas, and SHALL ask the user for a new export only when it is not. When the session has no tool that lists the canvas's files, plan SHALL ask the user whether the canvas changed since the export.

#### Scenario: Second slice of the same canvas
- **WHEN** a second slice is planned from the same canvas and its screens and their shared files are unchanged
- **THEN** plan uses the held zip and asks for nothing

#### Scenario: Screen changed
- **WHEN** a screen of the scope changed after the export
- **THEN** plan names the changed file and asks for a new export

### Requirement: Plan can go on without an export
When the user chooses to plan without an export, plan SHALL go on, SHALL save no design copy, and SHALL say before the yes and in the final report that the slice has none and that a build elsewhere needs the canvas.

#### Scenario: User has no zip
- **WHEN** the user picks "Plan without saved screens"
- **THEN** the reader reads the artboards from the canvas, the tasks keep their `Design` lines, and the commit holds no `designs/` file

#### Scenario: Canvas unresolved on this machine
- **WHEN** a `Design` line names a canvas that is unresolved on this machine
- **THEN** plan asks for no export of it, says once which artboards have no copy and that apply and validate will need the canvas, and carries on

### Requirement: Plan saves the packed screens as the design copies
After a confirmed slice is written and read back, and before verify runs, plan SHALL save the artboards that the `Design` lines name into `<slice folder>/designs/<canvas>/`, packed from the same zip the agents read. The copies SHALL be the design that apply and validate build and check against. Plan SHALL save nothing there before the yes.

#### Scenario: Copies saved after the write
- **WHEN** the user confirms a slice whose tasks name four artboards of canvas `mock-pages`
- **THEN** `designs/mock-pages/` holds the four `<stem>.dc.html` files, the files they load, the runtime and the record

#### Scenario: Old full link
- **WHEN** a `Design` line holds an old full link in place of a canvas name
- **THEN** the folder has a neutral name such as `canvas-1`, and no path holds a part of the link

#### Scenario: Slice redrawn
- **WHEN** plan rewrites a slice whose `designs/` folder holds copies of screens that no `Design` line names any more, or copies in the older form
- **THEN** those copies and the shared files only they used are removed, and every file that plan did not save is kept

### Requirement: Plan names a problem of a screen before the yes
Plan SHALL check the packed screens before the design checkpoint, and SHALL name in the checkpoint reply and in the reply that asks the yes/no each screen that is incomplete, was not checked or was refused, with the reason in plain words. The yes SHALL cover committing the incomplete ones as they are.

#### Scenario: Component does not draw
- **WHEN** the check reports that `Mock.NavBar` does not draw in two screens
- **THEN** both replies name the two screens and the missing navigation bar, and offer a new export

#### Scenario: Private link
- **WHEN** a screen was refused because it links to claude.ai
- **THEN** both replies say that this screen will have no copy, name the link's place without the link, and say how to fix it on the canvas

### Requirement: Plan commits the packed design copies
When plan commits, it SHALL stage by explicit path every file of the slice's packs, those with recorded problems included, and the deletion of a copy that a re-plan removed and git tracks. When git ignores any of these files, it SHALL stage no design copy, SHALL name the ignore line that covers them and the line to change, and SHALL commit the three plan files.

#### Scenario: Incomplete screen
- **WHEN** one of four packed screens is recorded as incomplete
- **THEN** the commit holds all four with the record, and the reply names the incomplete one

#### Scenario: Screens ignored by the project
- **WHEN** a line of the project's `.gitignore`, such as `*.dc.html`, ignores the packed screens
- **THEN** plan commits the three plan files, says that the design copies are not in the commit, prints the line to remove, and gives the commands that stage and commit the copies afterwards

#### Scenario: Removed copy
- **WHEN** a re-plan removed a copy that an earlier commit tracked
- **THEN** the commit also stages the deletion of that copy

## MODIFIED Requirements

### Requirement: Plan commits the plan files after the freeze
After a slice is written, read back, verified and its stories frozen, `jois-story-plan` SHALL commit the slice's plan files without asking, by explicit path, as `docs(plans): plan <backlog>/<slice>`. It SHALL print the short hash and the files, SHALL say it leaves `user-stories.csv` to the user, and SHALL NOT push or stage any other file but the move of an archived slice. On `main`, `master` or a detached HEAD it SHALL first create a feature branch as the `jois-git-commit-hygiene` rule says.

#### Scenario: Plan commits
- **WHEN** a slice with a pack of two screens is frozen on branch `feat/streaks`
- **THEN** plan stages `UC-<slice>.md`, `tasks.md`, `source.json` and each file of the pack by path, commits them with `docs(plans): plan <backlog>/<slice>` without asking, and names no other file

#### Scenario: Plan on main
- **WHEN** the slice is frozen while the branch is `main`
- **THEN** plan creates a feature branch named after the slice, commits the plan files there, and names the branch

#### Scenario: Files ignored by git
- **WHEN** `git check-ignore` reports the slice's `tasks.md` as ignored
- **THEN** plan says the files are ignored by the project's `.gitignore`, and commits nothing

#### Scenario: No git repository
- **WHEN** the current folder is not inside a git repository
- **THEN** plan commits nothing and says nothing more about git

#### Scenario: Early stop commits nothing
- **WHEN** the write is rejected, the read-back does not match, or a critical finding blocks the freeze
- **THEN** plan commits nothing

#### Scenario: Archived slice planned again
- **WHEN** the slice was in `slices/archived/<slice>/` and git tracks it there
- **THEN** the same commit holds `ARCHIVED.md` in `slices/<slice>/` and the deletion of each tracked file in `slices/archived/<slice>/`, so the branch holds one copy

### Requirement: Plan names the design copies before and after
When the slice's tasks have `Design` lines, the reply that asks the yes/no SHALL name the artboards the yes will also copy into `designs/` and commit. The final report of the run SHALL list each copy saved, whether the commit holds it, and each artboard with no copy with its reason.

#### Scenario: Question names the copies
- **WHEN** plan is about to ask the yes/no for a slice whose tasks name four artboards
- **THEN** the reply before the question says that the yes also saves and commits copies of those four artboards

#### Scenario: A copy is missing at the end
- **WHEN** a run ends with one artboard of the slice's `Design` lines not copied
- **THEN** the final report names that artboard and why it has no copy, beside the copies saved

#### Scenario: Copies not committed
- **WHEN** a run saved copies that the commit does not hold
- **THEN** the final report says so before anything else about the copies, with the reason and the commands that commit them

#### Scenario: Slice with no design
- **WHEN** no task of the slice has a `Design` line
- **THEN** neither reply mentions design copies

## REMOVED Requirements

### Requirement: Plan commits only clean design copies
**Reason**: It kept every screen with a live component out of the commit, so plans were committed without their designs.
**Migration**: "Plan commits the packed design copies" and, for private links, "A screen with a private link is not packed" of `canvas-export`.

### Requirement: Plan saves a copy of each design artboard
**Reason**: Copies come from the canvas export.
**Migration**: "Plan saves the packed screens as the design copies" and "Plan can go on without an export".

### Requirement: Plan bundles each saved board into the design copies
**Reason**: Bundling removed the runtime that draws the screens.
**Migration**: "Plan saves the packed screens as the design copies".

### Requirement: Plan reads a design board with either tool set
**Reason**: Copies are no longer made from downloaded boards.
**Migration**: The reader still reads a board with either tool set when there is no pack; see `plan-agents`.

### Requirement: A copy with only notes is clean
**Reason**: The export script does not report harmless references.
**Migration**: "A screen with a private link is not packed" of `canvas-export`, scenario "Harmless references".

### Requirement: Plan fetches the canvas files its copies need
**Reason**: The export holds every file of the canvas.
**Migration**: "The export script packs the named screens" of `canvas-export`.

### Requirement: Plan keeps the files of two canvases apart
**Reason**: Each canvas has its own folder in `designs/`.
**Migration**: "Plan saves the packed screens as the design copies".
