# Spec Delta

## MODIFIED Requirements

### Requirement: Each design link maps to one saved copy
Each link `<Canvas>#artboard-<stem>` in a `Design` line SHALL map to one saved copy in `<slice folder>/designs/<Canvas>/`: `<stem>.html` with its picture and structure, or `<stem>.dc.html` from a claude.ai export. For a slice planned earlier it is `<stem>.html` or `<stem>.dc.html` directly in `designs/`. A shared file is no artboard's copy. The `Design` line SHALL keep its link form, and the writer SHALL NOT require a copy to accept the line.

#### Scenario: Link and copy
- **WHEN** a task's `Design` line names `mock-pages#artboard-mock-settings` and the slice was packed from FigCraft
- **THEN** its copy is `designs/mock-pages/mock-settings.html` of the slice

#### Scenario: Copy from a claude.ai export
- **WHEN** the canvas folder holds `mock-settings.dc.html` and no `mock-settings.html`
- **THEN** that file is the copy

#### Scenario: Slice planned earlier
- **WHEN** a slice holds `designs/mock-settings.html` and no folder for the canvas
- **THEN** that file is the copy

#### Scenario: Same stem on two canvases
- **WHEN** two `Design` lines name the stem `mock-list` on `mock-a` and on `mock-b`, and both canvas folders hold it
- **THEN** each link maps to the file in its own canvas's folder

#### Scenario: Writer before the copies exist
- **WHEN** the writer checks a slice whose `designs/` folder does not exist yet
- **THEN** it accepts the `Design` lines as before
