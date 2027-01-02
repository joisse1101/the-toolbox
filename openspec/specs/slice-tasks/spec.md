# slice-tasks Specification

## Purpose
Defines the build-task checklist (`tasks.md`) of a slice: how the plan skill drafts and confirms it with the slice, its format, the checks that every criterion has a task, how ticks carry over a redraw, and how its progress and staleness are reported.

## Requirements

### Requirement: Tasks are written with the slice
The plan skill SHALL draft the build tasks of a slice together with the slice, show the complete text of `tasks.md` in the same reply as the slice document, and write both files in one write after one yes/no, so that the slice and its tasks are never out of step. The slice writer SHALL write `tasks.md` into the slice's folder, `<backlog>/slices/<slice>/`, next to `UC-<slice>.md`, and SHALL write nothing of either file when a check on either fails. After the write, the skill SHALL read the slice back and call it written only when both files read back as sent, with ticks as the writer carried them over.

#### Scenario: One review, one write
- **WHEN** the user confirms "Write this slice?" after seeing the document and the tasks
- **THEN** the writer writes `UC-<slice>.md`, `tasks.md` and `source.json` together

#### Scenario: A failing task check blocks the document
- **WHEN** a task fails a check and the document is valid
- **THEN** nothing is written and the reply names the task

#### Scenario: Slice without tasks
- **WHEN** a slice written before this capability has no `tasks.md`
- **THEN** it is read as before, and the next redraw writes a `tasks.md` with it

### Requirement: Task format
`tasks.md` SHALL hold one `## <flow>` group per flow of the slice's sequence diagrams, in the order of the document, and under each group a list of tasks. Each task SHALL be a checkbox line `- [ ] <task id> <title>` or `- [x] <task id> <title>`, followed by two indented lines, `Satisfies: <AC id>[, <AC id>] (steps <step ids>)` and `Verify: <how to verify the task>`. A task MAY carry a third indented line, `Design: <artboard link>[, <artboard link>]`, between `Satisfies` and `Verify`. A task id SHALL be `T-<slice>-<name>` in kebab-case and unique in the file. A step id SHALL exist in its flow's sequence diagram. The checkbox SHALL be the only record of whether a task is done.

#### Scenario: Valid task
- **WHEN** a task line is followed by a `Satisfies` line naming an `AC id` of the acceptance-criteria table and by a non-empty `Verify` line
- **THEN** the task passes the format check

#### Scenario: Valid task with a design line
- **WHEN** a task line is followed by a `Satisfies` line, a `Design` line naming one or more artboard links, and a non-empty `Verify` line
- **THEN** the task passes the format check

#### Scenario: Group is not a flow
- **WHEN** a `## ` group names a flow that has no sequence diagram in the document
- **THEN** the check fails and names the group

#### Scenario: Missing verification
- **WHEN** a task has no `Verify` line or an empty one
- **THEN** the check fails and names the task

### Requirement: Tasks cover every criterion
The writer SHALL refuse a `tasks.md` in which a task names an `AC id` that is not a row of the document's acceptance-criteria table, in which two tasks share an id, or in which a row of the table has no task. Stories SHALL be named by Title wherever a task text or a reply refers to one.

#### Scenario: Uncovered criterion
- **WHEN** a row of the acceptance-criteria table has no task naming its `AC id`
- **THEN** the writer refuses and names the `AC id` and its story by Title

#### Scenario: Unknown criterion
- **WHEN** a task names an `AC id` that is not in the table
- **THEN** the writer refuses and names the task and the `AC id`

### Requirement: Done state survives a redraw
When the slice is written again, the writer SHALL read the `tasks.md` already in the folder and set a task to done in the new file when the old file marked the task with the same task id as done and the text of every criterion the task names is, byte for byte, the text in the old document's table. The skill SHALL send every task unticked, and the writer SHALL decide each tick, so that a tick made by hand since the skill last read is never lost. A task whose criterion text changed SHALL be written unticked and a task id the new file no longer holds SHALL be dropped, and the writer's reply SHALL list each of them by task id and title, so that a reset or a drop is never silent. Sending the same slice again SHALL leave both files byte for byte unchanged.

#### Scenario: Tick kept
- **WHEN** a ticked task's criterion text is unchanged in the redrawn document
- **THEN** the task is written ticked

#### Scenario: Criterion reworded
- **WHEN** a ticked task names a criterion whose text changed
- **THEN** the task is written unticked and the reply lists it as reset

#### Scenario: Task removed
- **WHEN** the redrawn `tasks.md` no longer holds a ticked task's id
- **THEN** the reply lists the task as dropped

#### Scenario: Tick made by hand after the skill read
- **WHEN** the user ticks a task in the file after the skill read it and the slice is then written again
- **THEN** the tick is still there afterwards

#### Scenario: Repeated write
- **WHEN** the same slice and tasks are written twice
- **THEN** the second write changes no byte and says nothing changed

### Requirement: Staleness of tasks follows the slice
The tasks of a slice SHALL be reported stale exactly when the slice is stale, and the read script SHALL NOT keep a second record of staleness for them. The read script SHALL report, for a slice that has `tasks.md`, how many tasks are done out of the total, and SHALL change no tick.

#### Scenario: Story reworded
- **WHEN** a story of the slice changed since the slice was written
- **THEN** the read reports the slice as stale, and that report covers its tasks

#### Scenario: Progress
- **WHEN** a slice has 6 tasks of which 2 are ticked
- **THEN** the read reports 2 of 6 done

#### Scenario: Read changes no tick
- **WHEN** the read script is run on a slice with ticked tasks
- **THEN** no byte of `tasks.md` changes

### Requirement: Accepted layout forms
The writer SHALL accept a `tasks.md` that opens with a `# Tasks` title line, that has blank lines between tasks, and that lists the steps of a task as bare step ids separated by commas or spaces. It SHALL ignore text outside the `## <flow>` groups and the task lines. It SHALL refuse a step id written with its flow as a prefix, because the flow is the task's group.

#### Scenario: Title line
- **WHEN** the file opens with `# Tasks` before the first `## <flow>` group
- **THEN** the title line is ignored and the check passes

#### Scenario: Blank lines
- **WHEN** a blank line separates two tasks
- **THEN** both tasks are read and the check passes

#### Scenario: Flow-prefixed step
- **WHEN** a task cites a step as `pin 2.3` instead of `2.3`
- **THEN** the check fails and names the task and the step it could not find

### Requirement: Steps of a task naming several criteria
When a task names several `AC id` rows, the steps in its `Satisfies:` line SHALL be one list that applies to the task as a whole, and the writer SHALL check only that each step exists in the diagram of the task's flow. A step outside the Steps column of a named row SHALL NOT be refused by the writer.

#### Scenario: Pooled steps
- **WHEN** a task names two criteria and lists steps drawn from both rows
- **THEN** the check passes

#### Scenario: Step outside the row
- **WHEN** a task cites an existing step that the named row's Steps column does not list
- **THEN** the writer does not refuse it

### Requirement: Tasks link the artboards of their criteria
When the backlog's `design-index.csv` holds rows for the stories of the slice, the writer SHALL read that file itself and take the rows as the story index, keyed by story ID and criterion text. Every task that satisfies a criterion with artboards in the index SHALL carry a `Design` line naming at least one of that criterion's artboard links. The writer SHALL refuse the slice and name each task that lacks one. When `designs.json` links a canvas to the slice's scope and the file holds no row for a story in the slice, the writer SHALL refuse the slice and name the story.

#### Scenario: Screen task without a design line
- **WHEN** a task satisfies a criterion that the index points to two artboards, and the task has no `Design` line
- **THEN** the check fails, names the task and the criterion, and nothing is written

#### Scenario: Backend task
- **WHEN** a task satisfies only criteria that the index points to no artboard
- **THEN** the task needs no `Design` line and passes

#### Scenario: Backlog without a design
- **WHEN** `design-index.csv` holds no row for the slice's stories and `designs.json` links no canvas to the slice's scope
- **THEN** no task needs a `Design` line, and the check behaves as before

#### Scenario: Designed scope with a story that has no rows
- **WHEN** `designs.json` links a canvas to the scope and one story of the slice has no row in `design-index.csv`
- **THEN** the writer refuses the slice, names the story, and writes nothing

### Requirement: Design links name the scope's canvas
Every link in a `Design` line SHALL be built as `<Canvas>#artboard-<stem>` from the `Canvas` cell and one artboard stem of a row of the story index for a criterion the task satisfies. The `Canvas` cell is a canvas name, or a full link on a row written before canvas names. The writer SHALL refuse any other link, and SHALL NOT need `designs.json` to check a link.

#### Scenario: Link to another canvas
- **WHEN** a `Design` line names an artboard of a canvas that is not the `Canvas` of the criterion's row
- **THEN** the check fails and names the task and the link

#### Scenario: Link to an artboard of another criterion
- **WHEN** a `Design` line names an artboard that the index gives only for a criterion the task does not satisfy
- **THEN** the check fails and names the task and the link

#### Scenario: Story migrated from another backlog
- **WHEN** a migrated story's row carries a canvas that this backlog's `designs.json` does not list
- **THEN** a `Design` line built from that row's canvas and stem passes

#### Scenario: Link built from a canvas name
- **WHEN** a criterion's row has `Canvas` `habits-pages` and artboard `streaks-list-default-desktop`
- **THEN** the task's `Design` line names `habits-pages#artboard-streaks-list-default-desktop`, and `tasks.md` holds no claude.ai link

#### Scenario: Row with an old full link
- **WHEN** a criterion's row still holds a full claude.ai link in `Canvas`
- **THEN** a `Design` line built from that link and a stem passes

#### Scenario: Interaction artboard link
- **WHEN** a criterion's row lists the stem `signup-name-taken-interaction`
- **THEN** a `Design` line naming `<Canvas>#artboard-signup-name-taken-interaction` passes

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

### Requirement: The slice read script reports the design copies
For one slice whose `tasks.md` has `Design` lines, the plan skill's slice read script SHALL print one line per distinct artboard the lines name, giving the path of its copy, or `no copy` when `designs/` holds none. When two canvases hold the same stem, each line SHALL name the canvas. It SHALL change no file. A slice with no `Design` line SHALL get no such lines.

#### Scenario: Mixed copies
- **WHEN** a slice's `Design` lines name two stems and `designs/` holds the copy of one
- **THEN** the read script prints the path for the first stem and `no copy` for the second

#### Scenario: No design
- **WHEN** the slice's tasks have no `Design` line
- **THEN** the read script prints no design-copy line
