# Spec Delta

## MODIFIED Requirements

### Requirement: One canvas per designed scope
The skill SHALL draw each designed scope on the backlog's pages canvas, one shared Claude Design canvas per backlog, with one canvas page per flow. A design run SHALL add or change artboards on that canvas and SHALL NOT create a canvas per scope. A scope that `designs.json` already links to a canvas of its own, from before the pages canvas, SHALL keep that canvas for a redesign.

#### Scenario: Scope already designed
- **WHEN** design runs for a scope that `designs.json` already links to a canvas
- **THEN** the skill reads that canvas and works on it

#### Scenario: Second Feature of a backlog
- **WHEN** the backlog has a pages canvas and design runs for a Feature that has no canvas yet
- **THEN** the skill adds that Feature's flows as new canvas pages of the pages canvas, and creates no other canvas

#### Scenario: Older scope canvas
- **WHEN** `designs.json` links a scope to a canvas of its own made before the pages canvas existed
- **THEN** a redesign of that scope changes that canvas, and a new scope goes to the pages canvas

### Requirement: Design matches the project's existing look
The skill SHALL take the look from the backlog's Design System artifact when `designs.json` names one, reading it on every run, and SHALL use only its tokens and components. When none fits, it SHALL propose a new token or component and name it in its report. With no design system, it SHALL read the repo's design tokens or screens, then use defaults. It SHALL say which source each value came from.

#### Scenario: Design system recorded
- **WHEN** `designs.json` names a design system
- **THEN** the skill reads that artifact before drafting, and the artboards use its colours, type, spacing and components

#### Scenario: No component fits
- **WHEN** a screen needs a component that the design system does not have
- **THEN** the skill draws a proposed one, and the report names it as a proposal outside the design system

#### Scenario: Project has tokens
- **WHEN** `designs.json` names no design system and the project defines its colours in a theme file
- **THEN** the artboards use those colours and the skill names the file it read

### Requirement: The story index is a CSV file in the backlog
The story index SHALL be the file `<backlog>/design-index.csv`, with one row per acceptance criterion of each designed story and these columns: `Story ID`, `Story`, `Criterion`, `Kind`, `Artboards`, `Viewports` and `Canvas`. A row is keyed by the story's ID and by the criterion's exact text, as written after its `AC<n>:` label. The `Canvas` column SHALL hold a canvas name, never a link.

#### Scenario: One row per criterion
- **WHEN** a designed story has three criteria
- **THEN** the file holds three rows with that story's ID, in the story's criterion order

#### Scenario: Row columns
- **WHEN** a criterion is a failure case shown on two artboards
- **THEN** its row has `Kind` `failure`, both artboard file stems in `Artboards` separated by `;`, and the canvas name in `Canvas`

### Requirement: The index is written only through the design skill's writer
Design SHALL write `design-index.csv` only through a bundled writer script that checks the rows before writing, writes atomically and reads the file back. The writer SHALL refuse a row whose story is not in the backlog (except that a story no longer in the backlog, named with no criteria, has its rows dropped and is reported as gone), a second row for the same story and criterion, a `Kind` other than `main` or `failure`, an empty `Criterion`, and a canvas that is not a name `designs.json` defines. It SHALL have a check mode that writes nothing.

#### Scenario: Row for an unknown story
- **WHEN** the writer is given a row whose story ID is not in the backlog
- **THEN** it refuses, names the row and writes nothing

#### Scenario: Rows of a deleted story
- **WHEN** the writer is given a story ID that is not in the backlog, with an empty criteria list, and the file holds rows for it
- **THEN** it drops those rows and reports that the story is no longer in the backlog and how many rows were dropped

#### Scenario: Check mode
- **WHEN** the writer runs in check mode
- **THEN** it reports what it would write or refuse and the file is unchanged

#### Scenario: Canvas given as a link
- **WHEN** the writer is given a claude.ai link as the canvas
- **THEN** it refuses, says that the index holds a canvas name that `designs.json` maps to the link, and writes nothing

### Requirement: The repo keeps a pointer to the canvas and the story index
The skill SHALL record in `<backlog>/designs.json`, through its writer script, the design system link, each canvas name with its link, and each designed scope with its canvas name, and SHALL write the story index to `design-index.csv` through its writer. `designs.json` SHALL be the only file of the flow that holds an artifact link. The skill SHALL read each file back and call it written only when it matches.

#### Scenario: First publish
- **WHEN** the first publish of a scope on the pages canvas succeeds
- **THEN** `designs.json` gains one scope entry naming the canvas, `design-index.csv` gains the rows of the designed stories with that canvas name, and nothing else is written to the repo

#### Scenario: No link in committed files
- **WHEN** a design run ends
- **THEN** no file under the data folder other than `designs.json` holds a claude.ai link written by that run

### Requirement: Artboards show behaviour as well as layout
The artboards SHALL show layout, element placement, copy and look, and the behaviour the criteria describe: scrolling, form filling, validation, and each error message. Every failure criterion SHALL point to at least one error-state artboard, and the artboards of each flow SHALL be linked so that the flow can be clicked through. A criterion whose behaviour spans more than one screen state SHALL also point to an interaction artboard.

#### Scenario: Failure criterion
- **WHEN** a criterion says what happens when a name is already taken
- **THEN** the index points that criterion to an artboard showing the error state with its message

#### Scenario: Flow plays through
- **WHEN** a person plays a flow from the canvas
- **THEN** each step's artboard leads to the next one

#### Scenario: Behaviour across states
- **WHEN** a criterion says a name is checked when the field loses focus and a taken name shows an error
- **THEN** the index points that criterion to its page artboards and to one interaction artboard for the check

## ADDED Requirements

### Requirement: Interaction artboards explain behaviour
An interaction artboard SHALL be named `<flow>-<interaction>-interaction`, drawn once at desktop width, and placed on its flow's canvas page. It SHALL show the trigger, the steps as small copies that link to their page artboards, the rules and the edge cases. It SHALL name story IDs and SHALL NOT hold criterion text.

#### Scenario: Interaction board content
- **WHEN** design draws the interaction for a taken name
- **THEN** the artboard `signup-name-taken-interaction` shows the trigger, the linked steps, the rules and the edge cases, and names the story's ID

#### Scenario: Criterion reworded
- **WHEN** a criterion that points to an interaction artboard is reworded
- **THEN** the artboard needs no change for the index to be current

#### Scenario: Writer accepts the stem
- **WHEN** a row lists an artboard stem ending in `-interaction`
- **THEN** the index writer accepts it whatever the row's viewports are

### Requirement: Design finds its artifacts once per machine
When `designs.json` names no design system or no pages canvas, design SHALL settle each before drafting, as one question each. For the design system, it SHALL propose the user's default on claude.ai, or list the user's design systems by title, or offer none. For the pages canvas, it SHALL list the user's Design artifacts by title, or offer to create one. It SHALL record each choice through its writer.

#### Scenario: Default design system
- **WHEN** `designs.json` names no design system and the user has one marked default
- **THEN** design proposes that one by title, and records its link after the user agrees

#### Scenario: No pages canvas yet
- **WHEN** `designs.json` names no pages canvas and the user picks "Create one"
- **THEN** the canvas is created on the first publish and its name and link are recorded

#### Scenario: Fresh clone
- **WHEN** design runs in a clone that has `design-index.csv` and no `designs.json`
- **THEN** design asks for the design system and the pages canvas, and records them under the canvas names the index already uses

### Requirement: Canvas names are unique in the data folder
A canvas name SHALL be lowercase kebab-case. The pointer writer SHALL refuse a name that another backlog's `designs.json` in the same data folder maps to a different link. Design SHALL propose `<backlog>-pages` for a new pages canvas.

#### Scenario: Name taken by another backlog
- **WHEN** the writer is asked to map `habits-pages` to a link and backlog `iam` maps `habits-pages` to another link
- **THEN** it refuses, names both backlogs and links, and writes nothing

#### Scenario: Migrated rows resolve
- **WHEN** rows migrated from backlog `habits` name `habits-pages` and the target backlog's `designs.json` does not define it
- **THEN** the name resolves through `habits/designs.json` in the same data folder

### Requirement: Older links are still read and offered for conversion
A `Canvas` cell or a `designs.json` scope entry that holds a full claude.ai link SHALL still be read as that canvas. On a full design run or an update-index run in a backlog that has such rows, design SHALL offer once to record the link under a canvas name and rewrite those rows. It SHALL write only after the user agrees.

#### Scenario: Old rows read
- **WHEN** the checker reads rows whose `Canvas` holds a full link
- **THEN** it treats that link as the canvas and reports no error for it

#### Scenario: User agrees to convert
- **WHEN** the user agrees to convert the old link
- **THEN** `designs.json` maps a new name to the link, every row with that link holds the name, and both files are read back

#### Scenario: User declines
- **WHEN** the user declines the conversion
- **THEN** no file changes and the run goes on with the old link

### Requirement: The checker resolves canvas names
The design checker SHALL report each canvas name used by the backlog's rows together with its link from the local `designs.json` files of the data folder. It SHALL report a name that no such file defines as unresolved on this machine, and SHALL NOT guess a link.

#### Scenario: Name resolved
- **WHEN** the rows use `habits-pages` and `habits/designs.json` maps it to a link
- **THEN** the checker's output gives `habits-pages` with that link

#### Scenario: No designs.json on this machine
- **WHEN** the rows use `habits-pages` and no `designs.json` in the data folder defines it
- **THEN** the checker reports `habits-pages` as unresolved and still reports changed and missing stories
