# Spec Delta

## MODIFIED Requirements

### Requirement: The bundle script includes the canvas files a board links
When a board loads a stylesheet or an image by a relative path and that file is saved at the same path beside the board, the bundle script SHALL copy it into the output folder under a name that starts with `design-system.`, and SHALL point the reference at the copy. A file that several boards link SHALL be copied once. When the caller names a folder for canvas files, the script SHALL look only in that folder.

#### Scenario: Two boards share a stylesheet
- **WHEN** two boards link `app/tokens.css` and `app/tokens.css` is saved beside them
- **THEN** the output folder holds one copy of it, both output boards link that copy, and the script exits 0

#### Scenario: Copied stylesheet needs another file
- **WHEN** a copied stylesheet refers to `../fonts/mock.woff2`
- **THEN** the script reports that reference as a leftover of the copied file

#### Scenario: Path that climbs out
- **WHEN** a board links `../outside.css`
- **THEN** the script copies nothing for it and reports a leftover

#### Scenario: Named folder wins over a file beside the board
- **WHEN** the caller names a folder for canvas files, `app/tokens.css` is saved beside the board and the named folder holds another version of it
- **THEN** the script copies the version of the named folder

#### Scenario: Named folder lacks the file
- **WHEN** the caller names a folder that does not hold `app/tokens.css`, and an old copy is saved beside the board
- **THEN** the script does not use the old copy, prints `missing canvas file: project/app/tokens.css` and exits 3

### Requirement: Plan fetches the canvas files its copies need
Each time plan saves design copies, it SHALL download the canvas files its boards need into a new folder for each canvas, and run the bundle script once more. It SHALL NOT use a canvas file that an earlier save left. A file the canvas does not hold or that cannot be downloaded SHALL leave the copy flagged and SHALL NOT stop the run.

#### Scenario: Canvas with its own stylesheets
- **WHEN** the slice's boards link three stylesheets stored on their canvas
- **THEN** plan downloads the three files, bundles again, and commits the copies with those stylesheets

#### Scenario: File not on the canvas
- **WHEN** the script names a file that the canvas's file list does not hold
- **THEN** plan reports the file, marks the copy as flagged and carries on

#### Scenario: Slice redrawn after the canvas changed
- **WHEN** plan saves the copies of a slice again and a stylesheet has changed on the canvas since the last save
- **THEN** the copies use the stylesheet as the canvas holds it now
