# Design

## Context

The bundle script prints `missing canvas file: project/<path>` for a file that is not saved, and the caller fetches only those. `write-issue` saves into `.scratch/<name>-design/raw/`, and `jois-story-plan` into `.scratch/artifacts/`, which all slices share. Neither has a tool to delete files.

A mock test on 2026-12-25 confirmed the fault of the manual path: `--scan-only` exits 0 on a folder with one clean page, and 3 on the same page beside the `raw/` folder of a first try, because it scans every HTML file at any depth.

## Goals / Non-Goals

**Goals:**
- An old copy can never be used by accident. When a file cannot be fetched, the export says so.

**Non-Goals:**
- Downloading boards again in plan. The copies must show the design the slice was planned from.
- Removing old folders from `.scratch/`.

## Decisions

### D1. A new folder per run, not a refetch over the old one

With a new folder, a file that was not fetched is missing, and the script already reports that. The alternative was to print every canvas file, saved or not, and fetch each one over the old copy. It was rejected because a failed download would silently leave the old copy in use.

### D2. `mkdir` without `-p` makes the folder

`mkdir <folder>` fails when the folder exists, so making it and checking it are one step. On a failure the caller adds `-2`, then `-3`, and so on. In `write-issue`, `<name>` itself gets the number, so the folder and the zip stay a pair and an earlier zip is not replaced. The command runs `mkdir -p .scratch/` first, so that a missing parent is not taken for an existing folder. Both callers get plain `mkdir` in their allowed tools, limited to `.scratch/`.

### D3. The script takes `--files <folder>`

Plan keeps its boards in `.scratch/artifacts/`, where old canvas files may lie beside them, so it needs another place to look in. `--files <folder>` replaces the board's own folder as the place where a relative path is resolved. There is no fallback to the board's folder, because that would bring the old copy back. A path that leaves the named folder is never read. Without the option the script works as before, and `write-issue` does not need it.

Plan makes one folder per canvas and save, `.scratch/artifacts/files-<slice>-<canvas>`, with a number when it exists. Two canvases then never share a folder, so the step that fetches a repeated path again for the next canvas goes away.

### D4. A given zip gets `.scratch/<name>-export/`

It is made as in D2, once for each zip the user gives. The scan and the final zip read only that folder. The final zip keeps the name `.scratch/<name>-design.zip`.

## Risks / Trade-offs

- [Old folders pile up in `.scratch/`] → The folder is git-ignored and the files are small.
- [A second save of the same slice downloads the same files again] → A few small files, and it is the point of the change.
- [The steps are instructions for an agent] → The wording tests pin them, and the script's behaviour is tested by running it.
