# Spec Delta

## MODIFIED Requirements

### Requirement: One canvas per designed scope
The skill SHALL draw each designed scope on the backlog's pages canvas, one shared FigCraft file per backlog, with one page per flow. A design run SHALL add or change artboards in that file and SHALL NOT create a file per scope. A scope that `designs.json` links to a FigCraft file of its own SHALL keep that file for a redesign.

#### Scenario: Scope already designed
- **WHEN** design runs for a scope that `designs.json` already links to a FigCraft file
- **THEN** the skill reads that file and works on it

#### Scenario: Second Feature of a backlog
- **WHEN** the backlog has a pages canvas and design runs for a Feature that has no canvas yet
- **THEN** the skill adds that Feature's flows as new pages of the pages canvas, and creates no other file

#### Scenario: Older scope canvas
- **WHEN** `designs.json` links a scope to a claude.ai canvas made before FigCraft
- **THEN** the skill names `jois-figcraft-convert` and does not draw on the claude.ai canvas

### Requirement: Design matches the project's existing look
The skill SHALL take the look from the page `Design system` of the backlog's FigCraft file when it has one, reading it on every run, and SHALL use only its variables and components. When none fits, it SHALL propose a new token or component and name it in its report. With no design system, it SHALL read the repo's design tokens or screens, then use defaults. It SHALL say which source each value came from.

#### Scenario: Design system recorded
- **WHEN** the file has a page `Design system`
- **THEN** the designer reads it before drawing, and the artboards use its colours, type, spacing and components

#### Scenario: No component fits
- **WHEN** a screen needs a component that the design system does not have
- **THEN** the skill draws a proposed one, and the report names it as a proposal outside the design system

#### Scenario: Project has tokens
- **WHEN** the file has no design system and the project defines its colours in a theme file
- **THEN** the artboards use those colours and the skill names the file it read

### Requirement: No artboard is copied into the repo
The FigCraft file SHALL be the only place that a design run writes an artboard to. A stage that needs an artboard SHALL read it from that file or from a slice's design folder. A file that a read saves for the moment SHALL go under `.scratch/` and SHALL NOT be committed. Design SHALL NOT commit the FigCraft file itself, and SHALL say in its report when git does not ignore or track it.

#### Scenario: Agent reads an artboard
- **WHEN** an agent of a design run renders an artboard
- **THEN** the picture is under `.scratch/`, and `git status` shows no new file other than the FigCraft file

### Requirement: The first artboard is a cover page
The file's first page SHALL hold the artboard `Main`, a cover page. It SHALL list the flows and the name of each artboard, with links, and SHALL NOT list acceptance criteria or hold the story index as data. The file SHALL open on that page. Design SHALL read the story index from `design-index.csv`, never from `Main`.

#### Scenario: Cover opened by a person
- **WHEN** a person opens the file
- **THEN** the page with `Main` opens first and lists each flow with links to its artboards

#### Scenario: No criterion text on the canvas
- **WHEN** a story's criterion is reworded
- **THEN** no artboard of the file needs to change for the index to be current

### Requirement: The repo keeps a pointer to the canvas and the story index
The skill SHALL record in `<backlog>/designs.json`, through its writer script, each canvas name with the path of its FigCraft file, relative to the project root for a file inside the project and the full path otherwise, and each designed scope with its canvas name, and SHALL write the story index to `design-index.csv` through its writer. No file of the flow SHALL gain a claude.ai link. The skill SHALL read each file back and call it written only when it matches.

#### Scenario: First publish
- **WHEN** the first save of a scope in the pages canvas succeeds
- **THEN** `designs.json` gains one scope entry naming the canvas, `design-index.csv` gains the rows of the designed stories with that canvas name, and nothing but these is written to the repo

#### Scenario: No link in committed files
- **WHEN** a design run ends
- **THEN** no file under the data folder holds a claude.ai link written by that run

### Requirement: Design finds its artifacts once per machine
When `designs.json` names no FigCraft file for the pages canvas, design SHALL settle it before drafting as one question: a FigCraft file found in the project's designs folder, or a new one there, proposed as `<backlog>-pages.figcraft`. It SHALL ask nothing about the design system, which is a page of that file. It SHALL record the choice through its writer.

#### Scenario: Default design system
- **WHEN** the chosen file has a page `Design system`
- **THEN** design uses it and asks no question about it

#### Scenario: No pages canvas yet
- **WHEN** `designs.json` names no pages canvas and the user picks a new file
- **THEN** the file is created on the first save and its name and path are recorded

#### Scenario: Fresh clone
- **WHEN** design runs in a clone that has `design-index.csv` and no `designs.json`
- **THEN** design asks for the file once and records it under the canvas name the index already uses

### Requirement: Canvas names are unique in the data folder
A canvas name SHALL be lowercase kebab-case. The pointer writer SHALL refuse a name that another backlog's `designs.json` in the same data folder maps to a different file. Design SHALL propose `<backlog>-pages` for a new pages canvas.

#### Scenario: Name taken by another backlog
- **WHEN** the writer is asked to map `habits-pages` to a file and backlog `iam` maps `habits-pages` to another file
- **THEN** it refuses, names both backlogs and files, and writes nothing

#### Scenario: Migrated rows resolve
- **WHEN** rows migrated from backlog `habits` name `habits-pages` and the target backlog's `designs.json` does not define it
- **THEN** the name resolves through `habits/designs.json` in the same data folder

### Requirement: Older links are still read and offered for conversion
A `Canvas` cell or a `designs.json` entry that holds a claude.ai link SHALL still be read without an error and SHALL be reported as an old canvas. After the user converted that canvas, the pointer writer SHALL let the same canvas name change from the claude.ai link to the path of the FigCraft file, so that no row of the index changes. Design SHALL write only after the user agrees.

#### Scenario: Old rows read
- **WHEN** the checker reads rows whose canvas is a claude.ai link
- **THEN** it reports the canvas as old, names `jois-figcraft-convert`, and still reports changed and missing stories

#### Scenario: User agrees to convert
- **WHEN** the user has a converted file and agrees to use it
- **THEN** `designs.json` maps the same name to the file's path, the index rows stay as they are, and the file is read back

#### Scenario: User declines
- **WHEN** the user declines
- **THEN** no file changes and design draws nothing on the old canvas

### Requirement: The checker resolves canvas names
The design checker SHALL report each canvas name used by the backlog's rows together with its FigCraft file from the local `designs.json` files of the data folder. It SHALL report a name that no such file defines, or whose FigCraft file is missing, as unresolved on this machine, and SHALL NOT guess a path.

#### Scenario: Name resolved
- **WHEN** the rows use `habits-pages` and `habits/designs.json` maps it to a file that exists
- **THEN** the checker's output gives `habits-pages` with that path

#### Scenario: No designs.json on this machine
- **WHEN** the rows use `habits-pages` and no `designs.json` in the data folder defines it
- **THEN** the checker reports `habits-pages` as unresolved and still reports changed and missing stories

### Requirement: The story skill runs the checkpoint and keeps its index work after review
The `jois-story-design` `SKILL.md` SHALL list in `allowed-tools` the FigCraft tools it needs to read comments and check the connection, and its `description` SHALL say that the loop stops for the user to look and correct before the review rounds. The skill SHALL write the index rows from the designer's latest summary after "go to review" and before round 1's index check, and again after each review round's designer summary. It SHALL write none during checkpoint passes, and the final check and write SHALL stay after the last review round. A checkpoint correction that shows a story problem SHALL go to `jois-story-propose` as a review-round request problem does today.

#### Scenario: Correction shows a story problem
- **WHEN** the user's correction at the checkpoint shows that a criterion is wrong
- **THEN** the designer draws nothing for it and the skill offers it to `jois-story-propose`

#### Scenario: Index after review
- **WHEN** the user says "go to review" and the rounds end
- **THEN** the story index is checked and written after the last round, as before
