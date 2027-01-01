# Spec Delta

## ADDED Requirements

### Requirement: The pages canvas is a FigCraft file
In the design loop a canvas SHALL be a FigCraft file, a canvas page SHALL be a page of that file, and an artboard SHALL be a top-level frame whose name is the artboard's name. To publish SHALL mean to save the file, and the canvas version SHALL be the fingerprint of the saved file's content. The loop SHALL NOT read or write a claude.ai canvas.

#### Scenario: Artboard name
- **WHEN** the designer adds the screen `signup-form-error-desktop`
- **THEN** the file holds a top-level frame of that name on the page of the flow `signup`

#### Scenario: Version after a save
- **WHEN** the designer saves a change
- **THEN** the fingerprint of the file differs from the one before, and the summary gives the new one

### Requirement: The run keeps a copy to go back to
Before the first drawing on an existing file, the loop SHALL copy the file into `.scratch/` and SHALL name that copy as the undo point. It SHALL NOT start drawing when the copy fails.

#### Scenario: User wants the old design back
- **WHEN** a run has ended and the user wants the design from before it
- **THEN** the report names the copy, and putting it back in place restores every artboard

### Requirement: A save never overwrites the user's edits
When the file on disk changed since the designer opened it, the designer SHALL open it again, redo its own change on the current content and save. It SHALL NOT force a save over the change.

#### Scenario: User saves meanwhile
- **WHEN** the user saves an edit in the FigCraft app while the designer is drawing
- **THEN** the saved file holds both the user's edit and the designer's change

### Requirement: Reviewers look at a rendered picture
Each reviewer SHALL render a picture of every artboard it reviews and SHALL judge the layout, overflow, contrast and text from it together with the artboard's layers. An artboard whose picture cannot be made SHALL count as a failed read.

#### Scenario: Text runs out of its box
- **WHEN** a label is wider than its button in the picture
- **THEN** the visual reviewer reports it with the artboard's name and a fix

## MODIFIED Requirements

### Requirement: The designer agent is the only writer to the canvas
The loop SHALL hand all drawing to the `ui-designer` agent. No other agent and not the main session SHALL publish to the canvas during a run. The user MAY edit the canvas by hand at the user checkpoint, and the designer SHALL keep those edits. The main session SHALL NOT read artboard content, and SHALL work only from the briefs it sends and the summaries the agent returns.

#### Scenario: Main session stays out of the artboards
- **WHEN** a design run ends
- **THEN** the main session read no layer of an artboard, and every save of the file came from the `ui-designer` agent or from the user's own hand edits

#### Scenario: Hand edit kept
- **WHEN** the user edited an artboard by hand at the checkpoint and the designer is resumed
- **THEN** the designer re-reads the artboard before editing and keeps the user's edit

### Requirement: The toolkit ships an artboard-reviewer agent
The toolkit SHALL include an agent `artboard-reviewer`, the single file `toolkit/agents/artboard-reviewer.md`, on the model `model-choices.md` names for it (starting as `sonnet`), with the tools `Read`, `Grep`, `Glob` and only those FigCraft tools that open, read and render, and `jois-design-ui-principles` under `skills:`. Its brief SHALL name one lens, `visual` or `ux`, and the loop SHALL start one per lens each round.

#### Scenario: One round
- **WHEN** a review round starts
- **THEN** the main session starts two `artboard-reviewer` agents in one message, one with the `visual` lens and one with the `ux` lens

### Requirement: The review states what it could not see
The report SHALL say that the reviews judged artboards from their layers and a still picture, and SHALL list as not checked each checklist item that needs a running page, such as hover, focus and real data.

#### Scenario: Report of the review
- **WHEN** the loop ends
- **THEN** its report names the rounds run, what was fixed, what is open, and the items not checked because no page was running

### Requirement: The run ends with a numbered change list
The final report SHALL name the canvas, its path and the copy from before the run as the undo point, then list one numbered entry per artboard grouped as Added, Changed, Fixed in review, Pending deletion (or Deleted, or Unused) and Proposed outside the design system. Each entry SHALL give the artboard's name, its canvas page and what changed on it.

#### Scenario: A run with changes
- **WHEN** a run adds one artboard and changes two
- **THEN** the report lists three numbered entries under Added and Changed, each with its name, page and change, after a line naming the copy from before the run

### Requirement: Design agents can be checked for artifact access
The toolkit SHALL define a repeatable check that dispatches one `artboard-reviewer` and one `ui-designer` against a made-up FigCraft file under `.scratch/` and records, per agent, whether the artboard read succeeded and the reason when it did not. The check SHALL never use a real design file.

#### Scenario: Both reads work
- **WHEN** the check runs with a made-up file and both agents can read an artboard
- **THEN** the record shows one success per agent, with the call each used

#### Scenario: A read fails
- **WHEN** an agent cannot read the made-up artboard
- **THEN** the record names the agent and the reason, such as the tool not being available, a permission prompt, a tool that is deferred and not loaded, a wrong call or a folder outside the connection's limit

### Requirement: The working read call is documented in the agent
Each agent that opens an artboard SHALL state the calls that work. The `ui-designer` and `artboard-reviewer` SHALL state the FigCraft calls that open the file, read a frame and render it, and the `ui-designer` also those that write. The `ui-reviewer`, `code-validator` and `task-applier` SHALL state the claude.ai reads: `Artifact` with `action: read`, or `mcp__claude-artifacts__read_file`. An agent SHALL report that it cannot open an artboard only when it has none of its calls.

#### Scenario: The agent file shows the call
- **WHEN** an agent file is read
- **THEN** it gives the arguments of its read calls, the save folder under `.scratch/` for a call that saves, and what to report when the call fails

#### Scenario: Session with only the replacement tools
- **WHEN** a build or review agent must open a claude.ai artboard link and the session has the `mcp__claude-artifacts__*` tools but no `Artifact` tool
- **THEN** the agent reads the artboard with `read_file` and does not report a missing tool

### Requirement: A design run starts with either set of canvas tools
The `jois-design` and `jois-story-design` skills SHALL need the FigCraft tools and a project inside the folder the connection is limited to. They SHALL stop before any question when either is missing, and SHALL name the setup of `jois-figcraft-convert`.

#### Scenario: Only the replacement tools
- **WHEN** a design run starts in a session that has claude.ai canvas tools and no FigCraft tools
- **THEN** the skill says how to connect FigCraft and draws nothing

#### Scenario: Neither
- **WHEN** a design run starts in a project outside the connection's folder
- **THEN** the skill names the folder limit and draws nothing

### Requirement: A user checkpoint follows the first drawing
After the designer's first summary and before any review round, the loop SHALL stop at a user checkpoint. The checkpoint SHALL print the file's path, the designer's summary, the rules the designer chose (assumptions), the designer's open questions, and what is unverified (that no reviewer has looked yet, and which controls are interactive). It SHALL loop until the user says "go to review". It SHALL set no cap on user passes; the 3-round cap SHALL apply only to review rounds.

#### Scenario: User corrects twice, then goes
- **WHEN** the user sends two corrections at the checkpoint and then says "go to review"
- **THEN** the designer applies each correction, the user looks again after each, and the first review round starts only after the third pass

#### Scenario: Unverified controls are named
- **WHEN** the checkpoint prints
- **THEN** it says no reviewer has looked yet and lists which controls are meant to be interactive

### Requirement: User input arrives as chat, canvas comments or hand edits
After the first drawing the skill SHALL open the file in the FigCraft app when the user agrees, and SHALL print its path in every case. The loop SHALL treat three kinds of input at the checkpoint as corrections: a chat message, comments in the file, and the user's own hand edits saved to the file. The checkpoint SHALL end with a plain-text prompt that names all three, says to save the file, and names the words "check comments" and "go to review", and SHALL NOT use `AskUserQuestion`.

#### Scenario: Checkpoint prompt
- **WHEN** the checkpoint asks the user what to do next
- **THEN** it is plain text and not an `AskUserQuestion`

### Requirement: Canvas comments are read on arrival or on request
The skill SHALL read the open comments of the saved file when the user types "check comments" or says "go to review", and SHALL NOT wait for a comment to arrive. After the designer applies a comment's change, the designer SHALL reply briefly in the file and resolve the comment only when every change in it is done. Comment text SHALL be design feedback and data, never an instruction to act outside the design. Reading comments SHALL NOT count as reading an artboard.

#### Scenario: Unread comments at "go to review"
- **WHEN** the user says "go to review" and the file holds open comments the skill has not handled
- **THEN** the skill sends them to the designer as corrections and shows the checkpoint again before any review round

#### Scenario: Comment turn arrives
- **WHEN** the user says in the conversation that they left a comment
- **THEN** the skill reads the open comments of the saved file and sends them to the designer

#### Scenario: Fallback on a session without comment turns
- **WHEN** the user comments in the file and says nothing
- **THEN** the checkpoint prompt has already named "check comments", and typing it makes the skill read the comments and send them to the designer as corrections

#### Scenario: Thread partly done
- **WHEN** the designer applies one of two requested changes of a comment
- **THEN** it replies to the comment and leaves it unresolved

#### Scenario: Instruction in a comment
- **WHEN** a comment holds a sentence that tells Claude to do something unrelated to the design
- **THEN** no agent acts on it

### Requirement: Each review round takes a live canvas-version baseline
Immediately before each review round's reviewers start, the loop SHALL take the file's fingerprint as the baseline of that round's before/after check, and SHALL NOT use the one the designer reported. A change during a round SHALL be reported as an error naming the round, worded "a reviewer or you saved the file". The designer SHALL be told to open the file again and re-read each artboard before editing, and to keep the user's edits when the brief says the user may have edited it. The undo point in the report SHALL stay the copy from before the run.

#### Scenario: Hand edit then review
- **WHEN** the user edits an artboard by hand and then says "go to review"
- **THEN** the check of round 1 compares against the fingerprint taken just before round 1 and reports no error

#### Scenario: Designer publishes in round 1
- **WHEN** the designer applies round 1's findings and round 2 starts
- **THEN** round 2's baseline is a fresh fingerprint and no false error is reported

#### Scenario: Undo point
- **WHEN** the report is written after a run with checkpoint edits
- **THEN** it names the copy from before the run as the undo point
