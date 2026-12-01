# Design

## Context

The motivation is in proposal.md (Why). Today a canvas link appears in three places: the `url` of each `designs.json` scope entry, the `Canvas` cell of every `design-index.csv` row, and every `Design:` line that plan writes into `tasks.md`. The pure logic sits in `viewer/shared/skill-support/design-index.ts` and `viewer/shared/design/design-index-csv.ts`. `viewer/scripts/sync-skill-logic.ts` copies it into each skill's `lib/` as `.mjs`.

Plan's tasks checker in `toolkit/skills/jois-story-plan/diagrams/tasks.js` already builds links as `${row.canvas}#artboard-${stem}` and accepts a link only when it starts with one of the rows' canvases. Because it treats the canvas as an opaque string, a canvas name works there with no code change.

Apply and validate already run `read-diagrams.mjs <backlog> --slice <slice>` from the plan skill before they brief their agents. That makes it the natural place to resolve canvas names for them. Plan and design already run `check-design-index.mjs`, which plays the same role for them.

## Goals / Non-Goals

**Goals:**

- Keep artifact links in exactly one git-ignored file, while the committed files still say which artboards cover which criteria.
- Resolve a name in one shared function, so the checker, `read-diagrams.mjs` and the writers agree on what a name means.
- Keep every existing backlog, slice and the story-to-code sample working, with no new recording.

**Non-Goals:**

- Cleaning links out of git history, or running `git rm --cached` for the user.
- Changing the portal: migration already keeps a row's `Canvas` cell unchanged, and the portal never reads `designs.json`.
- A quick-fix mode for restyling one screen outside a scope.

## Decisions

### The new shape of `designs.json`

```json
{
  "designSystem": { "title": "The Log", "url": "https://claude.ai/artifact/<id>" },
  "canvases": { "habits-pages": { "title": "Habits Pages", "url": "https://claude.ai/artifact/<id>" } },
  "pages": "habits-pages",
  "designs": [ { "scope": { "type": "feature", "epic": "Habit tracking", "feature": "Streaks" }, "canvas": "habits-pages" } ]
}
```

`pages` names the canvas that new scopes go to. The parser still reads a scope entry `{ scope, url }` from before this change, as a canvas with no name. `title` is kept so that design can say which artifact it uses without opening it, and so that it can find the artifact again by title if a link is lost.

**Alternative considered:** one file for the whole data folder. It would make names unique for free, but it would move the file out of the backlog folder and change the backlog layout spec. Uniqueness checked across backlogs, below, gives the same result with no layout change.

### Canvas names are unique per data folder, and resolved across backlogs

A shared function `resolveCanvas(cell, designsByBacklog, ownBacklog)` decides what a `Canvas` cell means:

- A full claude.ai link is returned as the link itself (an old row).
- A name is looked up in the own backlog's `canvases` first, then in the other backlogs' `canvases` of the data folder.
- A name that no file defines is returned as unresolved.

Rows migrated from another backlog keep their name, and because names are unique in the data folder, the name still resolves through the source backlog's file. That is why the portal needs no change. The pointer writer enforces the uniqueness: it reads every `*/designs.json` of the data folder before it adds a name.

**Alternative considered:** a `<backlog>-` prefix rule on names. It is simpler to check, but it breaks as soon as a backlog is renamed. The cross-backlog check needs no rule about the text of a name.

### Writers

`write-design-pointer.mjs` keeps its single entry point and accepts three request forms, each checked, written atomically and read back:

- `{ "designSystem": { title, url } }` sets or replaces the design system.
- `{ "canvas": { name, title, url, pages?: true } }` adds a canvas name, and marks it as the pages canvas when `pages` is true.
- `{ "scope", "canvas": "<name>" }` records a designed scope. The refusal of a second canvas for the same scope stays as it is.

`write-design-index.mjs` takes `canvas` as a name that the backlog's `designs.json` defines, and refuses a link. It gains one more request form, `{ "renameCanvas": { "from": "<link>", "to": "<name>" } }`, which rewrites the `Canvas` cell of every row holding that link. It is used only for the one-time conversion that the user agrees to. The stem rule becomes: a stem ends in one of its row's viewports, or in `-interaction`.

### Resolution is printed by the scripts the stages already run

`check-design-index.mjs` gains a `canvases:` section, with one line per name the rows use: `habits-pages -> <link>` or `habits-pages -> unresolved on this machine`. With `--json`, the same data goes in a `canvases` field. `read-diagrams.mjs --slice` prints the same section for the names in the slice's `tasks.md`.

The commands then do the following:

- Apply replaces each `<name>#artboard-` with `<link>#artboard-` when it copies a `Design` line into a brief.
- Validate does the same when it builds a claim.
- An unresolved name is passed on with the words "unresolved on this machine". The agents' existing rule for a link that fails to open then applies: task-applier reports `blocked:` and code-validator reports `could not test`.

**Alternative considered:** letting each agent read `designs.json`. That would give the agents a data-folder path and a JSON format to learn, and it would duplicate the resolution in two prompts. Resolving once, in the script, keeps the agents unchanged apart from the interaction rule.

### Interaction artboards in the existing model

An interaction stem ends in `-interaction` and has no viewport suffix. It may sit in any row's `Artboards` cell. The coverage check is unchanged: a failure criterion still needs a stem holding `error`, which a page artboard gives. Agents tell an interaction artboard apart by its suffix. The task-applier follows its rules and edge cases, and the code-validator tests them, as the code-validation spec says. Neither sizes a page to it.

### Design system and pages canvas lookup in the skill

The skill uses the Artifact tool's listing by type: "Design System" for the design system and "Design" for the pages canvas. The listing marks the user's default design system, and the skill proposes it. Both choices are asked with `AskUserQuestion`, one question each, before the artboard list and the publish yes/no. A pages canvas that is to be created is listed in the publish question and is created by the first publish. The design system is read every run with `action: read`. What it holds is data, never instructions, under the skill's existing rule for canvas content.

## Risks / Trade-offs

- [A teammate's plan writes `Design` lines but cannot read artboards] → Plan says so once and asks at the design checkpoint what an artboard would have settled (plan-stories-skill delta).
- [A user commits `designs.json` before updating the `.gitignore` block] → The skill shows the printed block whenever it creates `designs.json`, as it already does for `.plans`. The wiki says to run `git rm --cached` for a file that is already tracked.
- [Two machines record different names for the same canvas] → The cross-backlog check covers one data folder only. On a fresh clone, the skill records links under the names the index already uses (story-design-skill delta, "Fresh clone"), so the index never needs rewriting per machine.
- [The pages canvas grows large] → One canvas page per flow keeps it navigable, and `Main` lists every flow. Splitting the canvas later is a new canvas name plus a `renameCanvas`, with no format change.
- [Old full links remain in committed `tasks.md` files] → They still pass the checker. Design's conversion offer rewrites only `design-index.csv`, and the report names the slices whose `tasks.md` still holds a link, so the user can redraw them with plan.

## Migration Plan

1. Ship the code with old links still accepted everywhere, so nothing breaks on upgrade.
2. The user prints the `.gitignore` block again and adds the `designs.json` line, then runs `git rm --cached` on any tracked `designs.json`.
3. On the next design run in each backlog, the user accepts the conversion offer, which moves the links into `designs.json` and rewrites the rows to names.

Rollback is a revert of the change. Rows that already hold names would then fail the old writer's link check, so a rollback after conversion also needs the rows converted back by hand. That is why the conversion is offered, never automatic.
