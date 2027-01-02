# Design

## Context

See proposal.md for the reason. Two places pack screens today with `jois-story-plan/canvas-export.mjs`: the plan skill and `/jois-git:write-issue`. The agents then read `designs/<canvas>/<stem>.dc.html` and the record `pack.json`.

Tested on FigCraft 0.21.0 on 2026-12-31, with no window: for one frame, `inspect.code` with `language: html` gives a complete page fragment with its styles, `inspect.designContext` gives the layers with texts, sizes, fonts, variables, components and what is missing, and `export` gives a picture. The HTML places layers at fixed positions unless a frame has an automatic layout.

## Goals / Non-Goals

**Goals:**

- The folder keeps its place and its record, so the agents and scripts that read it change little.
- A colleague or a build machine needs no FigCraft.

**Non-Goals:**

- Generating the project's code from FigCraft. The HTML shows the design; the builder still uses the project's own components.
- Converting design folders of slices that are already planned.

## Decisions

### D1. Three files for each screen

The picture shows the look, the structure gives exact texts, sizes, variables and components, and the page can be opened at its width in a browser. The HTML alone was rejected because its fixed positions would be copied into code. The picture alone was rejected because words and sizes would be guessed.

### D2. The script lives in the converter's skill

`toolkit/skills/jois-figcraft-convert/pack.mjs` sits beside the module that finds FigCraft. The plan skill and the issue command call it from the sibling skill folder, as the issue command calls the plan skill's script today. Each says what to install when it is missing.

### D3. The same record

`pack.json` keeps its form, so `canvas-export.mjs zip`, the checks before a commit and the agents' rule to read the record first work for both kinds. The page is compared with the picture through the browser call that the export check uses.

### D4. What stays for claude.ai

`canvas-export.mjs pack` and `zip` stay, for the converter and for the format of older packs. `accept` and `status` go with their tests, because nothing asks for an export any more. The agents keep reading `<stem>.dc.html`, and the read calls for claude.ai links in the build agents stay for slices planned before copies existed.

### D5. Live test and recording

The mock repo is built at `accepted`. Its FigCraft file stays inside the mock repo, and its sessions get a FigCraft entry of their own that is limited to it, because the user's entry reaches only their designs folder. Design, plan, apply and validate run live, with the answers in the prompts and Sonnet as the model. The installed copies in `~/.claude` load ahead of project copies, so each session is told to follow the edited files by path; nothing in `~/.claude` is changed. The new results replace the saved stages from `designed` on, as the sample's README describes. The README puts a whole walk at about $4 to $6; the run stops and reports when it passes $12.

## Risks / Trade-offs

- [A builder copies the fixed positions of the HTML] → the task agent's file says to use the picture and the structure, and the reviewer does not judge markup.
- [Pictures make a slice's folder larger in git] → one picture at normal size for each screen; archive removes the folder as today.
- [A headless session cannot look at the design checkpoint] → the prompt gives the corrections and "go to review" up front, as the recorded walk did for other stages.
- [An older slice loses its screens] → tests keep one pack of each older form and read it.
