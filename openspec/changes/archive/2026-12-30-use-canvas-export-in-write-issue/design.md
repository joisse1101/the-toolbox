# Design

## Context

Step 5 of `/jois-git:write-issue` downloads each named board, its stylesheets and images, runs `bundle-artboard.mjs`, and offers the export zip only when the script exits with 3. The export script and its commands are described in the design of `pack-canvas-export`, and the export folder and the wording of the request in the design of `use-canvas-export-in-plan`.

## Goals / Non-Goals

**Goals:**

- The same export, folder and check as planning, so one zip can serve a slice and an issue.
- No design code left that rebuilds a screen.

**Non-Goals:**

- Attaching the zip to the issue, which the host's command line cannot do.
- Changing issues that exist. Their zips hold the older files, and `ui-reviewer` still reads them.

## Decisions

### D1. The request ends the turn

The command already ends its turn for every question and goes on from the reply, so the export request does the same. A reply such as "saved" or a path both work. A path outside the project is read only when the user typed it.

### D2. The folder is `.scratch/canvas-exports/<canvas>/`

The conversation of an issue gives a link and often no canvas name. When a `designs.json` that the command can read names the link, that name is used, so that an export made for planning is found. Otherwise the name is a slug of the canvas's title from the conversation, or `canvas`. No part of the link goes into the path.

### D3. The script writes the zip

`Compress-Archive` of Windows PowerShell 5.1 writes `\` in entry paths, and `zip -j` drops folders. The older flat zip could live with both. The pack has folders that its screens refer to, so neither works. `canvas-export.mjs zip <folder> <file>` writes the zip with `node:zlib`, next to the reader it already has. The commands `Compress-Archive`, `zip`, `Expand-Archive` and `unzip`, and the download tools that no step uses any more, leave `allowed-tools`.

### D4. The secret scan covers the whole pack

The scan runs over every file, the runtime and `pack.json` included, because all of them are public in the attachment. A word such as `password` in the runtime's code is not a secret by itself. The command judges the line, as it does today.

### D5. The issue gives one server command

The block gives `npx --yes http-server . -a 127.0.0.1` and says that any local web server works. It installs nothing in the reader's project. The reader is often the next session, which then hands the folder to `ui-reviewer`.

### D6. The old script goes in this change

After this change nothing calls `bundle-artboard.mjs`. Its tests go with it, and so do the fixtures in `toolkit/tests/story/fixtures/boards/` and `canvas-files/` that no other test reads. The deletion is a commit of its own.

## Risks / Trade-offs

- [Every issue with a design now needs a click from the user when no export is held] → The user asked for this, because the hands-off way kept failing. One zip serves all issues and slices until a screen changes.
- [The command is reinstalled without the plan skill, or the other way round] → The command names the missing or older script and the installer, and stops.
- [An issue's zip grows by the runtime, about 60 to 100 KB when compressed (estimated)] → Hosts allow far more for an attachment.
