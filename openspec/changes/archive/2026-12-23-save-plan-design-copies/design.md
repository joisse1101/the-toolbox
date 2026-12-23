# Design

## Context

`read-artboards-with-replacement-tools` (archived 2026-12-21) made plan save no copy in a replacement-only session. It rejected the `paths` form of `mcp__claude-artifacts__read_file`, which downloads files, because the client chooses where they land. It rejected `Write` as a wider reach for a rare fallback. The fallback is in fact the normal case.

A ledger record of a later session in another project shows a manual save that worked. The record shows `read_file` calls with no `path`, then a shell copy from the session scratchpad into `.scratch/artifacts/`, then the bundle script. That the calls used `paths` is inferred from the record and is not yet checked.

`bundle-artboard.mjs` names each copy after its input file's name, so a downloaded board must be named `<stem>.dc.html` before it is bundled.

## Goals / Non-Goals

**Goals:**
- Copies are saved in a replacement-only session.
- A copy matches the canvas byte for byte whenever the download works.
- A missed copy is visible to the user.

**Non-Goals:**
- No change to `bundle-artboard.mjs`, `write-diagram.mjs`, verify or the freeze.
- A missing copy still does not block the freeze.
- No backfill command for slices planned earlier.
- No change to `write-issue`, the design skills or the agents.

## Decisions

**Download first, write second.** Plan calls `list_files` on the canvas, then `read_file` with `paths` where that answer allows it, and copies each downloaded file to `.scratch/artifacts/<name>`. The download keeps the text exact and keeps a large stylesheet out of the model's context. Writing the text with `Write`, as `write-issue` does, is the fallback, because `paths` is refused for an artifact that someone else has written to. Writing only was rejected: these copies are what apply and validate build against, and retyped markup can drift without any check noticing.

**The shell copy is the only step that leaves the project.** The client may put a download outside the project. Plan reads only the paths the tool's own reply lists, and copies them straight under `.scratch/`.

**Step 4 (no stylesheet) uses the same two ways.** The raw `.dc.html` is copied or written into `designs/`.

**`allowed-tools` gains `list_files`, `Write` and a `cp` pattern limited to `.scratch/artifacts/` and `designs/`.** The line pre-approves tools, so this avoids permission prompts in the middle of a run.

**The question and the final report name the copies.** The earlier message "save no copy" appeared once mid-run and was easy to miss.

## Risks / Trade-offs

- [The `paths` form may behave differently from the inference above] → Task 1.1 checks it on a mock canvas before the skill text is written.
- [A personal rule says never to read outside the project] → Only files the tool itself just saved are read. If the user rejects this, drop the download and use `Write` only.
- [A written file may differ from the canvas] → Used only when the download is refused, and the bundle script still reports holes and foreign references.
- [A global copy of the skill loads ahead of the project copy in a live test] → Check which copy loaded, and ask before writing to `~/.claude`.
