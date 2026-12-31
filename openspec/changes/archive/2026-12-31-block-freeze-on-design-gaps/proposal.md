# Proposal

Depends on: mark-no-screen-criteria

## Why

A story can be frozen while its design has gaps. Plan only mentions a criterion with no artboard and goes on, it carries on when a story has no design at all, and the freeze writer never reads the design index. The portal then shows the story as Planned and hides the gap. The design should be created or updated before the story is frozen.

## What Changes

- **BREAKING**: a story is frozen only when its design is complete or it is marked "No design needed". This also holds for a backlog with no screens, where each story needs the mark.
- The freeze writer refuses a story with no design, a changed design or a design gap, and names each reason. It still freezes the other stories of the request.
- Plan checks this right after the scope is settled. When a story is refused for its design, plan names every such story with its gaps, names the way to fix each, and stops before it asks for a canvas export or reads the sources.
- Plan no longer carries on when a scope has no design.
- A story that is already frozen does not stop a redraw of its slice for a gap. Plan names the gap as a warning.
- The portal shows a warning on a Planned story whose design has gaps, and its tooltip lists them.
- A design run may draw the missing artboards of a frozen story, because that changes the design index and not the story.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frozen-stories`: the freeze writer also needs a complete design or the "No design needed" mark.
- `plan-stories-skill`: plan stops on a design gap or a missing design instead of carrying on.
- `story-status`: a Planned story with design gaps carries a warning.
- `story-design-skill`: the missing artboards of a frozen story can be drawn.

## Impact

- Code: `viewer/shared/skill-support/design-index.ts`, `toolkit/skills/jois-story-plan/write-freeze.mjs` and `SKILL.md`, `toolkit/skills/jois-story-design/SKILL.md`, the generated `lib/` copies, and `story-status.ts`, `StoriesTable.tsx` and `backlog.css` of the Stories tab.
- Users: a story without screens now needs the "No design needed" tick before it can be planned. Stories that are already frozen stay frozen.

Wiki pages:

- modified wiki/user-guide/Story-To-Code.md
- modified wiki/user-guide/viewer/Story-Skills.md
- modified wiki/user-guide/viewer/Viewer-Guide.md
- modified wiki/contributing/viewer/architecture/Story-Skills-Internals.md
- modified wiki/contributing/viewer/architecture/Portal.md
