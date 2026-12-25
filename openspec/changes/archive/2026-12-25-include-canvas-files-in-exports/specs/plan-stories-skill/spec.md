# Spec Delta

## MODIFIED Requirements

### Requirement: The artboard bundle script makes a board open on its own
The plan skill SHALL hold a script that takes saved boards (`<stem>.dc.html`) and a design system stylesheet and writes, into a named folder, one `<stem>.html` per board and the stylesheet once as `design-system.css`. Each output board SHALL link only files of that folder or references the script reports, carry no canvas script or wrapper tag, and have its holes filled from its props defaults. The script SHALL write nothing outside the folder and fetch nothing.

#### Scenario: Static board bundled
- **WHEN** the script bundles a board whose only hole is `{{theme}}` with default `dark`
- **THEN** the output board has `data-theme="dark"`, links `./design-system.css`, loads no other script or stylesheet, and its link to a sibling board `<other stem>.dc.html` becomes `<other stem>.html`

#### Scenario: Board with logic
- **WHEN** a board's logic script handles a click as well as returning its props
- **THEN** the script still writes the board and reports that its scripted behaviour was dropped

#### Scenario: Unfilled hole
- **WHEN** a board has a hole whose name its props declare no default for
- **THEN** the script leaves the hole in place and names it in its report

### Requirement: Plan saves a copy of each design artboard
After a confirmed slice is written and read back, and before verify runs, plan SHALL save each artboard that a `Design` line of the slice's `tasks.md` names into `<slice folder>/designs/`, one file per artboard stem, read through the link the design checker resolves.

#### Scenario: Copies saved after the write
- **WHEN** the user confirms a slice whose tasks name four distinct artboards of a resolved canvas
- **THEN** after the read-back plan saves four `<stem>.html` files and one `design-system.css` in `<slice folder>/designs/`, and names them in its reply

#### Scenario: Nothing saved before the yes
- **WHEN** the user has not confirmed the slice
- **THEN** `<slice folder>/designs/` holds no new file

#### Scenario: No design system stylesheet
- **WHEN** the canvas names no design system whose stylesheet can be read, and the session has the `Artifact` tool
- **THEN** plan saves each board as read, `<stem>.dc.html`, and says the copies are for reading only

#### Scenario: Canvas unresolved on this machine
- **WHEN** a `Design` line names a canvas that is unresolved on this machine
- **THEN** plan saves no copy of its artboards, says once which artboards have no copy and that apply and validate will need the canvas for them, and carries on

#### Scenario: Slice redrawn
- **WHEN** plan rewrites a slice whose `designs/` folder holds a copy for a stem that no `Design` line names any more
- **THEN** plan removes that copy, keeps `design-system.css` and the canvas files copied beside it, saves the copies of the current `Design` lines afresh, and leaves every other file of the slice folder as it is

## ADDED Requirements

### Requirement: The bundle script includes the canvas files a board links
When a board loads a stylesheet or an image by a relative path and that file is saved at the same path beside the board, the bundle script SHALL copy it into the output folder under a name that starts with `design-system.`, and SHALL point the reference at the copy. A file that several boards link SHALL be copied once.

#### Scenario: Two boards share a stylesheet
- **WHEN** two boards link `app/tokens.css` and `app/tokens.css` is saved beside them
- **THEN** the output folder holds one copy of it, both output boards link that copy, and the script exits 0

#### Scenario: Copied stylesheet needs another file
- **WHEN** a copied stylesheet refers to `../fonts/mock.woff2`
- **THEN** the script reports that reference as a leftover of the copied file

#### Scenario: Path that climbs out
- **WHEN** a board links `../outside.css`
- **THEN** the script copies nothing for it and reports a leftover

### Requirement: The bundle script names what is missing
For each stylesheet or image of the canvas that a board loads and that is not saved beside it, the bundle script SHALL print its path on the canvas. For a board that loads a script of the canvas, it SHALL report the script as a leftover and SHALL name the live components that will not show.

#### Scenario: Stylesheet not saved
- **WHEN** a board links `app/tokens.css` and no such file is saved
- **THEN** the script prints `missing canvas file: project/app/tokens.css` and exits 3

#### Scenario: Live components
- **WHEN** a board loads `ds/mock/components/bundle.js` and holds an `<x-import>` tag for the component `Mock.Button`
- **THEN** the script copies no script, names `Mock.Button` as a component that will not show, and exits 3

### Requirement: Plan fetches the canvas files its copies need
When the bundle script names missing canvas files, plan SHALL download those the canvas holds and run the script once more. A file the canvas does not hold or that cannot be downloaded SHALL leave the copy flagged and SHALL NOT stop the run.

#### Scenario: Canvas with its own stylesheets
- **WHEN** the slice's boards link three stylesheets stored on their canvas
- **THEN** plan downloads the three files, bundles again, and commits the copies with those stylesheets

#### Scenario: File not on the canvas
- **WHEN** the script names a file that the canvas's file list does not hold
- **THEN** plan reports the file, marks the copy as flagged and carries on
