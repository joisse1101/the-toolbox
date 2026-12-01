# Proposal

## Why

The user designs each project in Claude artifacts from three sources: a **Design System** artifact (tokens, components, guidelines), one **pages canvas** (a Design artifact where each artboard is a whole web page), and the backlog's `user-stories.csv`. `jois-story-design` knows only the stories. It takes the look from repo code or defaults, makes a new canvas per scope (an Epic, a Feature or one story) and has no artboard that explains an interaction. So in every project the user has to name both artifacts again and ask for interaction boards by hand. Also, `designs.json`, `design-index.csv` and the `Design:` lines of `tasks.md` all commit the artifact links, and the user wants nobody who reads the repo to get those links.

## What Changes

- **Design system artifact.** Design reads the backlog's Design System artifact on every run and designs only with its tokens and components. When nothing fits, it proposes a new token or component and names it in its report. The first time, it offers the user's default design system from claude.ai, or asks the user to pick one. With no design system, it falls back to today's behaviour (the repo's tokens, or defaults).
- **One shared pages canvas per backlog.** A design run adds its scope's artboards to the backlog's pages canvas, with one canvas page per flow, instead of creating a canvas per scope. The first time, design asks which existing Design artifact is the pages canvas, or creates one. A scope that already has its own canvas from before this change keeps it.
- **Interaction artboards.** These are a second kind of artboard, named `<flow>-<interaction>-interaction` and drawn once at desktop width. Each shows the trigger, the linked steps (small copies of the page artboards), the rules and the edge cases, and names story IDs only, never criterion text. Design draws one for each criterion that involves more than one screen state. The index lists it next to the page artboards, and plan, apply and validate open it like any other artboard.
- **BREAKING: links stay off git.** `designs.json` becomes a `local` file, so the printed `.gitignore` block ignores it. It is the only file that holds artifact links: the design system, and a map of short **canvas names** (such as `habits-pages`) to canvas links. `design-index.csv` keeps its `Canvas` column, but it now holds a canvas name. Plan's `Design:` lines become `<canvas name>#artboard-<stem>`.
- **Names are resolved where a link is needed.** `check-design-index.mjs` (design and plan) and `read-diagrams.mjs` (apply and validate) turn each canvas name into its link from the local `designs.json` files of the data folder. A name they cannot resolve is reported as unresolved on this machine and never guessed.
- **Old links still read.** A `Canvas` cell or `Design:` link that still holds a full claude.ai link is read as before. On its next run in a backlog, design offers to move those links into `designs.json` and rewrite the rows with a name. The story-to-code sample keeps its recorded links, so it needs no new recording.

## Capabilities

### New Capabilities

None. Every behaviour belongs to an existing capability.

### Modified Capabilities

- `story-design-skill`: adds the Design System artifact as the look's first source, the shared pages canvas, interaction artboards, canvas names in the index, the local `designs.json` with its new shape, and the one-time conversion of old links.
- `plans-file-lifecycle`: `designs.json` becomes `local`, and `design-index.csv` stays `committed`.
- `slice-tasks`: `Design:` links are built from a row's canvas name, and an old full link still passes.
- `plan-stories-skill`: plan resolves canvas names through the checker before it reads artboards, and says so when a name cannot be resolved.
- `code-validation`: validate resolves the names in a claim's artboard links before it briefs the agent, and the agent reads an interaction artboard as a statement of behaviour rather than a screen to match.

## Impact

- **Design skill:** `toolkit/skills/jois-story-design/` (`SKILL.md`, `write-design-pointer.mjs`, `write-design-index.mjs`, `check-design-index.mjs`).
- **Plan skill:** `toolkit/skills/jois-story-plan/` (`SKILL.md`, `check-design-index.mjs`, `read-diagrams.mjs`).
- **Shared logic** in `viewer/shared/skill-support/design-index.ts` and `plans-files.ts`, which `viewer/scripts/sync-skill-logic.ts` copies into each skill's `lib/`.
- **Guidelines:** `viewer/shared/guidelines/design-conventions.md`, `diagram-conventions.md` and `plans-files.md`, with their generated copies.
- **Commands and agents:** `toolkit/commands/jois-code/apply.md` and `validate.md`, `toolkit/agents/task-applier.md` and `code-validator.md`.
- **Tests:** `viewer/test/shared/` (design index, plans files), and `toolkit/tests/story/` (pointer, index writer, checker, tasks design, write-diagram design, read-diagrams).
- **Wiki:** `wiki/Story-To-Code.md`, `wiki/viewer/Story-Skills.md`, `wiki/viewer/architecture/Data-Folder.md`, `wiki/toolkit/Toolkit-Guide.md`.
- **Existing projects:** a project that already committed `designs.json` must remove it from git's index itself (`git rm --cached`). No skill runs git for it. Links already in the git history stay there, and cleaning history is out of scope.
- **Teammates:** a teammate who clones the repo sees which artboards cover which criteria, but cannot open them. Apply blocks a screen task whose links it cannot resolve, and validate reports such a claim as `could not test`.
