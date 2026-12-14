# Design

## Context

See proposal.md, Why. Two things in the current code shape the approach.

- **The canvas is read in three places.** `jois-story-plan` reads it to draw the slice. `task-applier` and `code-validator` open it again from the `Design:` links. Plan already reads artboards with the Artifact tool, which can save the read file into a folder (`out_dir`). Today that folder is `.scratch/artifacts/`.
- **The slice folder is already git-ignored.** The printed `.gitignore` block ignores `.plans/*/slices/*/*` and re-includes only the committed files. So a new `designs/` subfolder is untracked with no change to the block.

GitHub has no API or `gh` command that attaches a file to an issue. Downloading an attachment from a public repo works with plain `curl` (checked on the user's example issue). A private repo is not checked.

## Goals / Non-Goals

**Goals:**

- Nothing reads the live canvas after the design is handed over: after write-issue for an issue, and after plan for a slice.
- A slice whose artboards all have copies needs no Artifact tool, so `/jois-code:run` can run it headless.
- Older issues and slices keep working, because a link is still read when no copy exists.

**Non-Goals:**

- Uploading or downloading an issue attachment from a command. The user attaches the zip, and downloads it by hand or by asking Claude.
- Any change to `opsx:*` commands or to `openspec/config.yaml`.
- Keeping copies after the work merges, or committing them anywhere.

## Decisions

### D1. Plan saves bundled copies

Plan already reads each artboard of the scope to draw the slice into `.scratch/artifacts/`. After the confirmed write and read-back, it also reads the stylesheet of the canvas's design system there, then runs the bundle script (D8) into `<slice folder>/designs/`. The folder then holds `<stem>.html` per artboard and one `design-system.css`. When the canvas names no design system with a readable stylesheet, plan saves the raw `<stem>.dc.html` instead, which agents can still read as text.

- **Alternative: a writer script that copies from `.scratch/artifacts/`.** Rejected. It adds a script and a second copy of each file, and plan already has the Artifact tool in its allowed tools.
- **Alternative: save during the design checkpoint.** Rejected, because it writes before the user's yes, which plan never does.

### D2. The slice writer prunes stale copies

When `write-diagram.mjs` writes `tasks.md`, it deletes each file in `designs/` whose stem no `Design` line names any more. It keeps `design-system.css`, which every bundled copy links to, and deletes nothing else. This keeps a redrawn slice from carrying copies of screens it no longer builds. Plan has no delete tool of its own, and the writer already owns the slice folder's contents.

- **Alternative: verify reports extra copies.** Rejected. A stale copy does no harm until a later redraw reuses its stem, and a report would only add a manual step.

### D3. The slice read script reports copies, and apply and validate use its report

`read-diagrams.mjs --slice` already prints a `canvases:` section for slices with `Design` lines. It gains a `copies:` section with one line per stem: `<stem> -> <absolute path>` or `<stem> -> no copy`.

- `/jois-code:apply` adds each path to the brief beside the unchanged `Design` line.
- `/jois-code:validate` puts each path on the claim. The throwaway checkout under `.scratch/` does not hold the ignored `designs/` folder, so the path must be absolute and point into the main checkout.
- `/jois-code:run` checks for the Artifact tool only when a stem has `no copy`.
- `jois-story-verify` turns each `no copy` line into a warning.

One reader means one place that decides how a link maps to a copy. The lookup accepts `<stem>.dc.html` and `<stem>.html`, so a copy renamed by hand still counts.

### D4. Cleanup deletes `designs/` with the working files

`remove-working-files.mjs` gains the `designs/` folder in its delete list and lists each file in it, tracked or untracked, as it does for the working files. It removes that one folder recursively and no other subfolder.

### D5. write-issue exports, zips and scans, then the user attaches

- **Export:** the same reads as D1, into `.scratch/<name>-design/raw/`, then the bundle script (D8) writes `<stem>.html` and `design-system.css` into `.scratch/<name>-design/`, so each file opens on double-click. The command finds the script in the installed plan skill, as `/jois-code:apply` finds `read-diagrams.mjs`.
- **Zip:** `Compress-Archive` on Windows and `zip -j` elsewhere, into `.scratch/<name>-design.zip`. The files sit at the top of the zip, so unzipping into `.scratch/<name>-design/` restores the same layout.
- **Scan:** the existing secret scan runs over each exported file too, because the zip is public wherever the issue is.
- **Tools:** the command's `allowed-tools` gain `Artifact`, `Write`, `Bash(git check-ignore:*)`, `Bash(node *jois-story-plan*bundle-artboard.mjs*)` and the two zip commands.
- **Attach:** the report step tells the user to drag the zip into the issue. write-issue still never edits an issue, so the body names the zip file, and the attachment's link appears where the user drops it.

### D6. The issue's own text carries the download step

There is no new command and no `config.yaml` line. The design block tells the reader to download and unzip the zip, to build from the files and to run `ui-reviewer` against them. `jois-story-explore` and `opsx:explore` treat issue text as data, so neither downloads on their own. The user asks for the download, which keeps a network fetch an explicit choice.

### D7. task-applier's copy rule is narrowed to board files

The rule becomes: never commit or place an artboard file, or a screenshot of one, in the repo. Adapting an artboard's markup into the project's own components is allowed, because that is the build itself. `code-validator` and `ui-reviewer` write no project code, so their rule stays.

### D8. A bundle script makes a board open on its own

Task 1.1 showed that a saved board does not open as designed. It loads `./support.js` and a stylesheet at `/_blob/<id>`, paths that exist only on claude.ai, so a copy on disk shows unstyled text even with internet access. Its `{{theme}}` hole stays unfilled, and its links name `<stem>.dc.html`.

`toolkit/skills/jois-story-plan/bundle-artboard.mjs` fixes this with no network access. It copies the stylesheet once as `design-system.css`, links each board to it, drops the canvas scripts and wrapper tags, fills each hole from its props default and rewrites the links to `.html`. The stylesheet comes from the design system artifact that the canvas's `canvas.json` names under `designSystems`, file `project/components/bundle.css`. With it, the checked board looked as designed at 1440 x 900, and its tab links opened the sibling files.

Behaviour that a board scripts for the canvas is dropped, and the script reports it. Interaction artboards and the acceptance criteria describe that behaviour in words, which is what a builder reads anyway.

- **Alternative: link the claude.ai paths directly.** Rejected. They likely need a sign-in, and a public zip would carry claude.ai links.
- **Alternative: bundle the canvas runtime too.** Rejected for now. It is about 230 KB per file, untested offline, and keeps behaviour no builder needs to run.
- **Alternative: inline the stylesheet into each board.** Rejected. It adds about 38 KB per board, and one shared file is easier for an agent to read.

Size, from the checked canvas: a board is 1 to 13 KB and the stylesheet about 38 KB, so ten boards come to about 130 KB before zipping. None of it reaches the repo: slice copies are git-ignored and removed at cleanup, and the issue zip sits in the ignored `.scratch/` and on the issue.

## Risks / Trade-offs

- [The design system type may move or rename `project/components/bundle.css`, or change the board markup the bundle script rewrites.] → The script reports a hole it cannot fill and write-issue stops when the stylesheet is missing, so a change shows up as a stop, not as a wrong file. Checked on one canvas only.
- [Scripted canvas behaviour is lost in the bundled copy.] → The script names each board that loses it, and interaction artboards carry the behaviour in words.
- [The copy goes stale if the user changes the design on purpose after planning.] → This is intended: the copy is what was planned. Running plan again on the slice refreshes the copies, and verify reports any that are missing.
- [The issue zip is public on a public repo.] → The secret scan covers the files, and the user reads the draft before confirming.
- [A private repo's attachment may need a browser sign-in to download.] → Downloading is the user's step, so they can save the file by hand. Not checked.
- [Copies grow the data folder until cleanup.] → They are small HTML files, ignored by git, and removed at cleanup.

## Migration Plan

No data migration. Existing slices have no `designs/` folder, so the read script reports `no copy` for each stem and everything reads the link as today. Running plan again on such a slice saves the copies. Existing issues keep their canvas-name block, and `ui-reviewer` still accepts a link.

## Open Questions

- Whether `Compress-Archive` sits in PowerShell 5.1's default modules on every Windows machine the toolkit targets. It is in Windows 10 and later, which is assumed, not checked.
