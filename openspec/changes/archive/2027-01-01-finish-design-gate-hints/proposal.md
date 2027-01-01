# Proposal

Depends on: none

## Why

Planning now refuses a story whose design is not finished, but two places still follow the old rule. The tooltip of a Not started story offers planning as a next step, which plan refuses. The session status report counts a story as designed when the design index holds any row for it, so it can name a Feature as next to plan while its design has gaps.

## What Changes

- The tooltip of a Not started story names designing it, or ticking "No design needed" when it has no screens. It no longer offers planning.
- The session status report counts a story as designed only when its design is finished or it is marked "No design needed". A design with gaps, or one the story changed after, no longer counts.
- The Planning row words its count to match: "have a finished design or need none".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `story-status`: the next step that the Not started tooltip names.
- `session-status-report`: which open stories count as designed, and so which Feature is next.

## Impact

- Code: `story-status.ts` of the Stories tab and `toolkit/skills/jois-session-status/` (`read-status.mjs`, `status-rows.mjs`, `SKILL.md`).
- Users: the report needs a `jois-story-plan` that holds the shared design check. With an older one it names the skill to reinstall and still shows the changes.

Wiki pages:

- modified wiki/user-guide/viewer/Viewer-Guide.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
