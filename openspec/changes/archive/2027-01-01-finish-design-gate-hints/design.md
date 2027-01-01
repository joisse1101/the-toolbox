# Design

## Context

`designStates` in `viewer/shared/skill-support/design-index.ts` answers whether a story's design is finished. The portal and the freeze writer share it, and `jois-story-plan` carries a generated copy. `read-status.mjs` already loads its readers from the installed `jois-story-plan`. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**

- One answer to "is this design finished" for the portal, the freeze writer and the session report.

**Non-Goals:**

- Listing the gaps in the session report. The portal and plan already name them.
- Changing the statuses, their order or the freeze rule.

## Decisions

- **Load `designStates` from the plan skill.** The report already needs that skill, so it gets no copy of its own. A generated copy inside `jois-session-status` was the alternative, and it could differ from the copy that plan uses to refuse a story.
- **Let an older plan skill fail the existing way.** The loader already names a missing function and asks for a reinstall. Falling back to the old count would bring the wrong answer back without saying so.
- **Keep `designed` as a yes or no for each story.** `status-rows.mjs` needs nothing more, so only its wording changes.

## Risks / Trade-offs

- [A user installs the report without the newer plan skill and loses the slice and planning tables] → The note names the skill and `Install-Toolkit.ps1`, and the changes table still shows.
