# Spec Delta

## ADDED Requirements

### Requirement: Plan saves a copy of each design artboard
After a confirmed slice is written and read back, and before verify runs, plan SHALL save each artboard that a `Design` line of the slice's `tasks.md` names into `<slice folder>/designs/`, one file per artboard stem, read through the link the design checker resolves. It SHALL bundle each board with the canvas's design system stylesheet through its artboard bundle script. The copies SHALL be the design that apply and validate build and check against, so the canvas can change afterwards.

#### Scenario: Copies saved after the write
- **WHEN** the user confirms a slice whose tasks name four distinct artboards of a resolved canvas
- **THEN** after the read-back plan saves four `<stem>.html` files and one `design-system.css` in `<slice folder>/designs/`, and names them in its reply

#### Scenario: Nothing saved before the yes
- **WHEN** the user has not confirmed the slice
- **THEN** `<slice folder>/designs/` holds no new file

#### Scenario: No design system stylesheet
- **WHEN** the canvas names no design system whose stylesheet can be read
- **THEN** plan saves each board as read, `<stem>.dc.html`, and says the copies are for reading only

#### Scenario: Canvas unresolved on this machine
- **WHEN** a `Design` line names a canvas that is unresolved on this machine
- **THEN** plan saves no copy of its artboards, says once which artboards have no copy and that apply and validate will need the canvas for them, and carries on

#### Scenario: Slice redrawn
- **WHEN** plan rewrites a slice whose `designs/` folder holds a copy for a stem that no `Design` line names any more
- **THEN** plan removes that copy, keeps `design-system.css`, saves the copies of the current `Design` lines afresh, and leaves every other file of the slice folder as it is

### Requirement: The artboard bundle script makes a board open on its own
The plan skill SHALL hold a script that takes saved boards (`<stem>.dc.html`) and a design system stylesheet and writes, into a named folder, one `<stem>.html` per board and the stylesheet once as `design-system.css`. Each output board SHALL link only `./design-system.css`, carry no canvas script or wrapper tag, and have its holes filled from its props defaults. The script SHALL write nothing outside the named folder and fetch nothing.

#### Scenario: Static board bundled
- **WHEN** the script bundles a board whose only hole is `{{theme}}` with default `dark`
- **THEN** the output board has `data-theme="dark"`, links `./design-system.css`, loads no other script or stylesheet, and its link to a sibling board `<other stem>.dc.html` becomes `<other stem>.html`

#### Scenario: Board with logic
- **WHEN** a board's logic script handles a click as well as returning its props
- **THEN** the script still writes the board and reports that its scripted behaviour was dropped

#### Scenario: Unfilled hole
- **WHEN** a board has a hole whose name its props declare no default for
- **THEN** the script leaves the hole in place and names it in its report

## MODIFIED Requirements

### Requirement: Never writes outside diagrams
The skill itself SHALL write only the slice, the copies of its design artboards in the slice's `designs/` folder, and the context map, and one more thing: the `Frozen` flag of the stories a confirmed slice covers (see `frozen-stories`). It SHALL write the slice and the context map through its own writer scripts, and the freeze SHALL happen only after the user confirms and only through its own validated freeze writer, which changes no other cell of the backlog. It SHALL NOT write the proposals, the reviews, the lexicon or anything in the target repo, SHALL NOT change any field of a story other than the `Frozen` flag, and SHALL NOT run the writer scripts of the other story skills itself. A change to a story or a term is made by `jois-story-propose` (or `/jois-story:propose`), loaded in the same session, under its own checks and yes/no.

#### Scenario: Asked to change a story
- **WHEN** the user asks to change a story during the session
- **THEN** the skill does not change it itself; it offers `jois-story-propose` for the change and, once the user agrees, loads it

#### Scenario: The skill never calls a story writer
- **WHEN** the skill is drafting, checking or writing a slice
- **THEN** it runs no writer of `jois-story-propose` or `jois-story-review`

#### Scenario: Freeze after the confirm
- **WHEN** the user confirms a slice that covers `B1-IAM-0001` and `B1-IAM-0002`
- **THEN** after the slice is written the skill runs its freeze writer for those two stories, and the backlog differs only in their `Frozen` cells

#### Scenario: Freeze refused for a story with no ID
- **WHEN** a slice covers a story with no ID
- **THEN** the freeze writer refuses that story, the story stays not frozen, and the skill tells the user which story it could not freeze and why

#### Scenario: Asked to edit story text
- **WHEN** the user asks the skill to reword a story's acceptance criterion, whether or not the story is frozen
- **THEN** the skill writes nothing to the story and offers `jois-story-propose` for the change; for a frozen story it also says that a change needs a superseding story

#### Scenario: Design copies stay in the slice folder
- **WHEN** plan saves the copies of a slice's artboards
- **THEN** every file it saved is under `<slice folder>/designs/`, and no file of the target repo changes
