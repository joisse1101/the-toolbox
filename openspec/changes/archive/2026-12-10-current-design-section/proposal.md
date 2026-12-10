# Proposal

## Why

A wiki `design.md` page holds each archived slice in a marked block, and a rerun of `/jois-code:archive` replaces that block from the slice's plan. Nothing tells other changes where to record a design change instead. In a reference project, a refactor made outside any slice (a backend framework switch) edited a decision row inside a slice's block. Rerunning archive for that slice would have brought the old decision back without a warning. This is change 4 of issue 172.

## What Changes

- Each `design.md` page (and the design part of a flat topic page) gets a `## Current design` section outside every slice block. It sits directly under the page title, before the first block, and starts with a one-line comment that states the rule.
- The section holds the design decisions in force as one table, `| Decision | Why | Source |`. The Source cell starts with a key: `<backlog>/<slice> <D id>` for a slice's decision, or the change that made it (an OpenSpec change name, a PR or a commit subject). Prose or a diagram may follow the table.
- `/jois-code:archive` appends one row to that table for each decision of the slice whose key the section does not hold yet. It never edits or deletes a row or any other text of the section, on a first run or a rerun. Started by the user it shows the rows as a diff first. In run mode it writes them and logs one `decisions.md` bullet per appended row.
- A key the section already holds with other text is kept as it is and named in the last report. That difference is not a contradiction that stops run mode.
- A page that has slice blocks but no section gets the section first, seeded from the decision rows of every block as they read now. So a decision edited inside a block before this change is carried over with its edited text before any block is replaced.
- Slice blocks become read-only history: only archive writes them, and a rerun still replaces the slice's own block from its plan.
- The OpenSpec archive guidance that `/jois-init:docs` writes into `openspec/config.yaml` gains one line: a change that alters a recorded design edits the page's `## Current design` section (adding it under the title when missing), never a slice block or a `## Sources` row. This repo's own `openspec/config.yaml` gets the same line.
- `jois-story-plan` and `jois-story-verify` read `## Current design` first and treat it as winning over a slice block, because a block may be out of date.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-archive`: the current design section, archive's append-only rule for it, the seeding of a page without it, and the run-mode exemption from the contradiction stop. The rerun requirement says the section stays outside the markers.
- `toolkit-init-docs`: the OpenSpec archive guidance names the current design section.
- `plan-stories-skill`: plan reads the current design section first.
- `verify-story-skill`: verify compares against the current design section first.

## Impact

Toolkit files:

- `toolkit/commands/jois-code/archive.md`: the wiki layout, steps 5, 7 and 8c, the run-mode log shapes, the Resuming section and the version.
- `toolkit/tests/test_archive_command.py`: phrase pins for the section rules.
- `toolkit/skills/jois-init-docs-templates/openspec-archive-guidance.yml`: one more line in the managed block.
- `toolkit/skills/jois-story-plan/SKILL.md` and `toolkit/skills/jois-story-verify/SKILL.md`: one sentence each, and their versions.

This repo's files:

- `openspec/config.yaml`: the managed archive guidance block gets the same line.

Wiki pages:

- `wiki/toolkit/Command-Details.md`: the archive section.
- `wiki/toolkit/Docs-Setup.md`: the OpenSpec guidance bullet.
- `wiki/viewer/Story-Skills.md`: one sentence each for plan and verify.

Not changed: `toolkit/commands/jois-init/docs.md` and the template skill's `SKILL.md`, because open PR #179 edits both and init already copies the guidance file as a whole. The story-to-code sample's recorded `archived` stage keeps its old page shape, because it is a recording. It doubles as the migration test case.

Existing projects get the opsx guidance line only after they rerun `/jois-init:docs`. Archive adds the section to a page the next time it archives a slice into it.
