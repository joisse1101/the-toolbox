# Design

## Context

See proposal.md for the reason. The two design skills share one loop description and one conventions file, whose sources are in `viewer/shared/guidelines/` and which `viewer/scripts/sync-skill-logic.ts` copies into the skills. The change `figcraft-connect-and-convert` gives the connection, the converter and the layout of a converted file: one page per canvas page, one frame per screen, and a page `Design system`.

FigCraft 0.21.0 run headless keeps its own copy of a file in memory. A window sees a change after a save, and a save is refused when another process changed the file. Both come from FigCraft's documentation; the first tasks check them.

## Goals / Non-Goals

**Goals:**

- The same way of working for the user: ask, look, correct, "go to review", report.
- Names, flows and the story index stay as they are, so an index needs no new rows after a conversion.

**Non-Goals:**

- Drawing on claude.ai and FigCraft side by side.
- Handing screens to planning, issues or building. The next change does that.
- FigCraft's own shared sessions. Its online sharing uploads the file without encryption, so no skill uses it.

## Decisions

### D1. Keep the words canvas, artboard and publish

The loop and the specs say what each word means for a FigCraft file, in one place. Renaming the words everywhere was rejected: the index column is named `Canvas`, and the change would touch every story file for no gain.

### D2. `designs.json` holds a path

A canvas entry becomes `{ "title", "file" }`, with `file` ending in `.figcraft`: relative to the project root when the file is inside the project, as in the sample, and otherwise its full path. An entry with `url` is still read, as an old canvas. `designSystem` is no longer written, because the design system is a page of the same file; an old value is kept and ignored. The writer lets a name go from `url` to `file` and never from one `file` to another.

`designs.json` stays git-ignored, because a full path holds the user's name and an old entry can hold a private link.

### D3. The file is in the user's designs folder

The user decided that designs live outside the projects, in the folder FigCraft is connected to, with the same subfolders as the projects folder beside it. With designs in `<parent>/Designs`, the project `<parent>/Repos/team/app` has `<parent>/Designs/team/app/<canvas name>.figcraft`. So FigCraft can reach no code, all worktrees of a project share one file, and nothing large or private can be committed by mistake. `design/` in the project was rejected for these reasons.

`connect.mjs --where` prints that folder. It reads the designs folder from the FigCraft entry, takes the main checkout of the project also when it runs in a worktree, and drops the first part of its path below `<parent>`. A project that is not below `<parent>` gets a folder with its own name.

### D4. The fingerprint is the version

SHA-256 of the saved file replaces the canvas version. The undo point is a copy at `.scratch/design-undo/<canvas name>-<time>.figcraft`. FigCraft's version history was rejected, because a headless undo from it was not tested.

### D5. What each agent may call

- `ui-designer`: the FigCraft tools for reading, drawing, batches, saving and pictures. It opens the file, works in batches and saves after each finished screen, so a turn limit loses little.
- `artboard-reviewer`: only `open_file`, `inspect_document`, `get_node`, `design_context` and `screenshot`. `run_command` can write, so it is left out. This is stronger than today, where the reviewer has to restrain itself.
- The main session reads comments and the fingerprint, and never a layer.

Agent files list the tools by their full names, such as `mcp__figcraft__open_file`. The first task checks live that a subagent receives them.

### D6. Reading a large file

A file can hold about 500 screens. The agents ask for the outline of one page first and then for single frames, and never for the whole file.

### D7. Tests

Text tests keep checking the skill and agent files. A new test drives the documented calls against a made-up file with the installed FigCraft, and skips with a message without it. The live check of both agents uses a made-up file under `.scratch/`.

## Risks / Trade-offs

- [A subagent does not receive the tools of a server set up in user settings] → checked in task 1.1 before anything else; the change stops there when it fails.
- [Two sessions draw on one file at once] → a refused save makes the later one read again; the documentation says to run one design at a time.
- [The user forgets to save a hand edit] → the checkpoint prompt says to save.
- [Drawing through tools costs more turns than writing HTML] → batches, and the live check records the turns used.
- [After this change planning still expects a claude.ai export] → the next change is stacked on this one and both merge together.

## Migration Plan

A project with a claude.ai canvas runs `jois-figcraft-convert` once, then the next design run records the file under the same canvas name. To go back, install the previous version of the toolkit; the claude.ai canvas was never changed.
