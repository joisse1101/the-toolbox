# Spec Delta

## MODIFIED Requirements

### Requirement: Plan bundles each saved board into the design copies
Plan SHALL bundle each board with the canvas's design system stylesheet through its artboard bundle script. The copies SHALL be the design that apply and validate build and check against, so the canvas can change afterwards.

#### Scenario: Board bundled with the stylesheet
- **WHEN** plan saves the copy of a board of a slice with one canvas, and that canvas names a readable design system
- **THEN** the copy links `./design-system.css` and opens on its own, and a later change to the canvas does not change it

## ADDED Requirements

### Requirement: The bundle script can name the canvas in its file names
When the caller gives the bundle script a canvas name, the script SHALL write the stylesheet as `design-system.<canvas>.css` and each copied canvas file under a name that starts with `design-system.<canvas>.`, and SHALL point the boards at those names. It SHALL refuse a name that is not lowercase words joined by hyphens. Without a canvas name, the file names SHALL stay as they are.

#### Scenario: Two canvases in one folder
- **WHEN** the script bundles a board of canvas `mock-a` and then a board of canvas `mock-b` into one folder, and both canvases hold a different `app/tokens.css` and a different design system stylesheet
- **THEN** the folder holds both versions of both files, and each board links only the files of its own canvas

#### Scenario: Canvas name refused
- **WHEN** the caller gives the canvas name `Mock/A`
- **THEN** the script writes nothing and exits 2

#### Scenario: No canvas name
- **WHEN** the caller gives no canvas name
- **THEN** the script writes `design-system.css`, as before

### Requirement: Plan keeps the files of two canvases apart
When the `Design` lines of a slice name more than one canvas, plan SHALL bundle the boards of each canvas with that canvas's own design system stylesheet and name, so that no canvas overwrites a file of another. With one canvas it SHALL give no canvas name.

#### Scenario: Slice with two canvases
- **WHEN** a slice's tasks name boards of `mock-a` and of `mock-b`
- **THEN** `designs/` holds `design-system.mock-a.css` and `design-system.mock-b.css`, and each board shows the styles of its own canvas

#### Scenario: Old link in place of a name
- **WHEN** one of the two canvases is recorded only as an old full link
- **THEN** plan uses a neutral name such as `canvas-2` for it, and no file name holds a part of the link

#### Scenario: Slice with one canvas
- **WHEN** all `Design` lines of a slice name the same canvas
- **THEN** the copies link `./design-system.css`, as before
