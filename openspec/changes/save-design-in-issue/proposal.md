# Proposal

## Why

Both routes from a design to code read the live claude.ai design canvas while the code is built and checked. An issue written by `/jois-git:write-issue` names the canvas and its artboards. A slice's `Design:` lines point `task-applier` and `code-validator` at the canvas too. So any edit to the canvas while the work is open changes what gets built and checked, and the canvas stays frozen until the work is done. Saving the artboards as files when the work is handed over frees the canvas for the next design.

## What Changes

- `/jois-git:write-issue` opens the canvas the conversation names. It exports each named artboard as a standalone HTML file and zips the files into `.scratch/`. It scans the files for secrets, because they become an issue attachment.
- The issue's design block names the zip and tells the reader to download it and unzip it into `.scratch/<name>-design/`. It says to build from the files, reusing their markup where it fits the codebase or translating it into the codebase's own components. It says to run `ui-reviewer` against the files and to delete the folder once the change is merged.
- **BREAKING:** the design block no longer names the canvas and artboard labels as the source. It names the zip and the files in it.
- GitHub has no command-line way to attach a file to an issue. After the issue is created, write-issue tells the user to drag the zip into it. Downloading the zip stays a manual step: the user does it, or asks Claude to (for example during `opsx:explore` or `jois-story-explore`). No new command is added.
- `jois-story-plan` saves a copy of every artboard named in a `Design:` line into `<slice folder>/designs/`.
- The `designs/` folder is a local working folder, ignored by git through the printed `.gitignore` block.
- `jois-story-verify` reports a `Design:` artboard that has no copy.
- `/jois-code:apply` and `/jois-code:validate` brief their agents with the path of each copy. `task-applier` and `code-validator` read the copy and never open the live canvas when a copy exists.
- `/jois-code:run` needs the Artifact tool only when a `Design:` artboard has no copy.
- `/jois-code:archive` cleanup mode deletes `designs/` together with the slice's other working files, after the slice's PR has merged. The code is then the only source of truth for the screens.
- `task-applier` keeps the rule against copying a design into the repo, narrowed to the board files and screenshots of them. Markup adapted into the project's own components is ordinary code and is allowed. `code-validator` and `ui-reviewer` write no project code, so their rule stays as it is.
- `ui-reviewer` reads saved copies from any folder under `.scratch/` and from a slice's `designs/` folder, not only from `.scratch/artifacts/`. Its brief may leave out the artifact name when it gives a copy.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-write-issue`: the command opens the named canvas, exports and zips the artboards, scans them, and writes a design block that names the zip and the download step instead of canvas and artboard names.
- `ui-reviewer-agent`: the agent reads saved copies from more folders, prefers a copy over a link, and accepts a brief with no artifact name when it gives copies.
- `plan-stories-skill`: plan saves a copy of each `Design:` artboard into the slice's `designs/` folder.
- `verify-story-skill`: verify reports a `Design:` artboard with no saved copy.
- `slice-tasks`: the `Design:` line keeps its link form, each link maps to one copy in `designs/` by its artboard stem, and the slice read script prints the path of each copy or `no copy`.
- `toolkit-skills`: `task-applier` reads the copy named in its brief before any link, and `/jois-code:apply` adds each copy's path to the brief. The copy rule is narrowed.
- `code-validation`: validate passes each copy's path with the claim, and `code-validator` reads the copy before any link.
- `code-slice-run`: the run needs the Artifact tool only when a `Design:` artboard has no copy.
- `code-archive`: cleanup mode deletes the slice's `designs/` folder with the working files.
- `plans-file-lifecycle`: the file table lists `slices/<slice>/designs/` as local and removed by archive, and the printed `.gitignore` block keeps ignoring it.
## Impact

- Commands: `toolkit/commands/jois-git/write-issue.md` (its tool list gains the Artifact tool, a file-writing tool and a zip command), `toolkit/commands/jois-code/apply.md`, `validate.md`, `run.md` and `archive.md`.
- Agents: `toolkit/agents/task-applier.md`, `code-validator.md` and `ui-reviewer.md`.
- Skills: `toolkit/skills/jois-story-plan/` (`SKILL.md`, `read-diagrams.mjs`, `remove-working-files.mjs`, `references/plans-files.md` and the copies of that file in the other story skills), and `toolkit/skills/jois-story-verify/SKILL.md`.
- Tests: `toolkit/tests/story/` for the plan scripts, and the toolkit's `check_toolkit.py` for versions.
- The story-to-code sample (`toolkit/sample/story-to-code/`) records no canvas, so its saved stages are expected to pass unchanged. This is not checked yet.
- Issues written before this change keep their canvas-name block. The agents still accept a link when no copy exists, so those issues and older slices still work.

Wiki pages:

- modified wiki/toolkit/Command-Details.md
- modified wiki/toolkit/Task-Agent.md
- modified wiki/Story-To-Code.md
- modified wiki/viewer/Story-Skills.md
