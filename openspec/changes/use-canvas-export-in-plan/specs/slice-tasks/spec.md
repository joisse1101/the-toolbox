# Spec Delta

## MODIFIED Requirements

### Requirement: Each design link maps to one saved copy
Each link `<Canvas>#artboard-<stem>` in a `Design` line SHALL map to one saved copy: the file of that stem in `<slice folder>/designs/<Canvas>/`, or, for a slice planned earlier, `<stem>.html` or `<stem>.dc.html` directly in `designs/`. A shared file is no artboard's copy. The `Design` line SHALL keep its link form, so the canvas stays named as the copy's origin, and the writer SHALL NOT require a copy to accept the line.

#### Scenario: Link and copy
- **WHEN** a task's `Design` line names `mock-pages#artboard-mock-settings`
- **THEN** its copy is `designs/mock-pages/mock-settings.dc.html` of the slice

#### Scenario: Slice planned earlier
- **WHEN** a slice holds `designs/mock-settings.html` and no folder for the canvas
- **THEN** that file is the copy

#### Scenario: Same stem on two canvases
- **WHEN** two `Design` lines name the stem `mock-list` on `mock-a` and on `mock-b`, and both canvas folders hold it
- **THEN** each link maps to the file in its own canvas's folder

#### Scenario: Writer before the copies exist
- **WHEN** the writer checks a slice whose `designs/` folder does not exist yet
- **THEN** it accepts the `Design` lines as before

### Requirement: The slice read script reports the design copies
For one slice whose `tasks.md` has `Design` lines, the plan skill's slice read script SHALL print one line per distinct artboard the lines name, giving the path of its copy, or `no copy` when `designs/` holds none. When two canvases hold the same stem, each line SHALL name the canvas. It SHALL change no file. A slice with no `Design` line SHALL get no such lines.

#### Scenario: Mixed copies
- **WHEN** a slice's `Design` lines name two stems and `designs/` holds the copy of one
- **THEN** the read script prints the path for the first stem and `no copy` for the second

#### Scenario: No design
- **WHEN** the slice's tasks have no `Design` line
- **THEN** the read script prints no design-copy line
