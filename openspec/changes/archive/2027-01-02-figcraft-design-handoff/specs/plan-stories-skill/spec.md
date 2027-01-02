# Spec Delta

## ADDED Requirements

### Requirement: Plan packs the screens from the FigCraft file
When the rows of the scope name artboards of a canvas whose FigCraft file is on this machine, plan SHALL pack them with the screen pack script before it dispatches the reader, and SHALL ask the user for nothing. When the file is not on this machine or FigCraft is not installed, plan SHALL say once which artboards have no copy and carry on without them.

#### Scenario: Designed Feature
- **WHEN** the user plans a Feature with four artboards in a FigCraft file
- **THEN** plan packs the four into its working folder, asks for no export, and dispatches the reader with the folder

#### Scenario: Old claude.ai canvas
- **WHEN** `designs.json` maps the canvas to a claude.ai link
- **THEN** plan names `jois-figcraft-convert`, says that the slice will have no design copies when the user goes on, and waits for the answer

#### Scenario: No design
- **WHEN** the scope has no design rows
- **THEN** plan packs nothing and says nothing about a pack

## MODIFIED Requirements

### Requirement: Plan uses the artboards as a source
Plan SHALL treat the artboards a criterion points to as a source for the slice, next to the stories, the lexicon and the code. It SHALL read them from the pack. A decision an artboard settles, such as an error message's text or a field's order, SHALL NOT be asked again at the design checkpoint, and its decision row SHALL cite the artboard as `<canvas name>#artboard-<stem>`, never a link.

#### Scenario: Error text shown on an artboard
- **WHEN** an error-state artboard shows the message for a taken name
- **THEN** plan draws that message in the failure branch, cites the artboard, and does not ask the user for the text

#### Scenario: Artboard contradicts a criterion
- **WHEN** an artboard shows a behaviour that its criterion does not describe
- **THEN** plan reports the difference as a finding and asks the user which one holds, and draws nothing of it before the answer

#### Scenario: Interaction artboard as a source
- **WHEN** a criterion points to an interaction artboard that lists an edge case
- **THEN** plan draws that edge case in the flow and cites the interaction artboard

### Requirement: Plan saves the packed screens as the design copies
After a confirmed slice is written and read back, and before verify runs, plan SHALL save the artboards that the `Design` lines name into `<slice folder>/designs/<canvas>/`, from the same pack the agents read. The copies SHALL be the design that apply and validate build and check against. Plan SHALL save nothing there before the yes.

#### Scenario: Copies saved after the write
- **WHEN** the user confirms a slice whose tasks name four artboards of canvas `mock-pages`
- **THEN** `designs/mock-pages/` holds the picture, page and structure of each of the four, the images they use and the record

#### Scenario: Old full link
- **WHEN** a `Design` line holds an old full link in place of a canvas name
- **THEN** plan saves no copy for it, says why, and no path holds a part of the link

#### Scenario: Slice redrawn
- **WHEN** plan rewrites a slice whose `designs/` folder holds copies of screens that no `Design` line names any more, or copies in an older form
- **THEN** those copies and the shared files only they used are removed, and every file that plan did not save is kept

### Requirement: Plan names a problem of a screen before the yes
Plan SHALL check the packed screens before the design checkpoint, and SHALL name in the checkpoint reply and in the reply that asks the yes/no each screen that is incomplete, was not checked or was left out, with the reason in plain words. The yes SHALL cover committing the incomplete ones as they are.

#### Scenario: Component does not draw
- **WHEN** the record says that two screens use a font that is not installed
- **THEN** both replies name the two screens and the font

#### Scenario: Private link
- **WHEN** a screen was left out because it holds a claude.ai address
- **THEN** both replies say that this screen will have no copy, name the place without the link, and say to remove it in the FigCraft file

## REMOVED Requirements

### Requirement: Plan asks for the canvas export at the start
**Reason**: The screens come from the FigCraft file on disk.
**Migration**: Convert the claude.ai canvas with `jois-figcraft-convert`.

### Requirement: Plan reuses an export whose screens have not changed
**Reason**: Plan packs from the current file on every run, so no copy can be out of date.
**Migration**: None is needed.

### Requirement: Plan can go on without an export
**Reason**: There is no export to go without. The new requirement on packing says what happens when the file is not on this machine.
**Migration**: None is needed.
