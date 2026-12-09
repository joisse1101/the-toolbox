# Design

## Context

See proposal.md - Why. Three facts shape the approach.

The checker from change 1 finds a routing row by its shape. A routing row is a table line anywhere in the root `CLAUDE.md` that links a page under `wiki/<folder>/`, so it does not care whether the table sits inside the markers. Moving the table therefore needs no checker change, and a project that declines the migration still passes.

The reference projects hold three different starting points:

- The opsx project keeps a hand-written table headed `| Working on | Read |` outside the markers. Init's one-row table sits inside them as well.
- The GitHub story-to-code project's markers wrap a hand-written section above the routing heading, and its only table carries a hand-added row.
- This repo's block holds the table with four hand-added rows.

Archive's write limits are enforced twice, by its `allowed-tools` frontmatter and by `toolkit/tests/test_archive_command.py`, which pins the exact list. Any wider scope must change both.

## Goals / Non-Goals

**Goals:**

- One rule for finding the routing table, used by archive and described in init's migration, that picks the right table in all three starting points.
- A migration that loses no line, whichever of the three starting points it meets.
- Navigation edits that fit both wiki layouts: topic folders (an overview, a reference and a design page each) and audience folders (a user guide folder plus contributor folders).

**Non-Goals:**

- Adding rows that are already missing. The checker reports them, and the project adds them by hand.
- Writing user guide pages. Change 5 of issue 172 sets that standard. This change only links such a page when a slice adds one.
- Choosing a new Home or sidebar group's heading or audience. A new group goes at the end of the list, and the user moves it when the diff is shown.

## Decisions

### Find the table by its links, not its header or markers

Archive picks the first table that links a page under `wiki/<folder>/`. If there is none, it takes the table that links `wiki/Home.md`. If there is still none, it adds a starter table. This is the checker's own notion of a routing row, so archive writes where the checker reads.

Three alternatives were rejected:

- **Matching the template header** `| If you work on | Read first |`. In the opsx project it picks init's one-row table and splits routing across two tables.
- **Any table that links Home.** It fails the same way, because the hand table there links Home only in a paragraph.
- **A second marker pair around the table.** It brings back the marker idea this change removes, and every hand-kept table would need markers added first.

### Migrate by carrying lines out, never by replacing them

Init's normal marker rule replaces the whole block with the template. Applied to the old routing block, that rule would delete hand rows and, in the story-to-code project, a whole hand-written section. The migration instead builds the new file from three parts:

- the hand lines above the `## Where the docs are` heading, moved above the begin marker;
- the template's heading and bullets, kept between the markers;
- the table, moved below the end marker, or merged into a table already outside.

The user then sees one diff and answers once.

Because rows are always kept, a row that archive appends to a table still inside the markers is never lost. Archive therefore needs no special case for a project that has not migrated, and the scenario "Table still inside init's markers" relies on this.

A merge appends only rows whose links the outside table lacks. In the opsx project, that adds the Home row to its hand table and removes the inside table. Dropping the Home row instead was rejected, because the merge should never decide that a row is redundant.

### Place navigation per page, copying the siblings

Archive used to add one Home link per new topic. It now adds a Home link and a sidebar link for every page it creates, placed after the last link to a page in the same folder and in that sibling's form. This form is the indent and the ": purpose" text. One rule then serves:

- the flat sidebar of the story-to-code project;
- the nested, audience-grouped sidebar of the opsx project;
- this repo's sidebar, whose hand-edit comment sits at the bottom.

A page in a new folder starts a group at the end. Archive cannot know the audience before change 5 defines page kinds, so it does not guess one.

### Let the sidebar link Home once

The opsx project's sidebar starts with Home, and the checker forbade any Home link. A single Home link costs nothing in the built wiki, so the checker now fails only on a second one. Step 4 of init loses its "delete that one Home line" advice, and the sidebar template's comment changes to match.

### Widen archive's write scope by one file, Edit only

`allowed-tools` gains `Edit(CLAUDE.md)` and `Bash(git add CLAUDE.md)`, but not `Write(CLAUDE.md)`. So archive cannot create or overwrite the file, and any other write still prompts the user. Slice spec-change rows that name `../CLAUDE.md` stay refused, because the routing row is archive's own navigation step, not slice content.

### Extend the opsx guidance line instead of adding a command

The opsx archive has no command in this toolkit, only guidance lines. The checker names each missing piece, and the docs-check workflow fails the pull request. So one longer line that ends with "fix every problem it reports" closes the loop without new machinery.

## Risks / Trade-offs

- [The heading anchor `## Where the docs are` is missing or renamed in a project's block] → The migration does not guess where the hand lines end. It still carries the table out, so no row is lost, shows the diff and says that every other line between the markers would be lost, so the user can decline.
- [The first table with a `wiki/` folder link is not the routing table, for example a table of page sizes in `CLAUDE.md`] → The user sees the diff in manual mode. In run mode the row lands there, and the PR diff shows it. This is rare in the reference projects, so no further rule is added.
- [A new group at the end of Home lands under the wrong audience heading] → The diff shows it, and change 5 can refine placement once page kinds exist.
- [The story-to-code sample's saved stages may stop matching archive's output] → Run `sample-stages.test.mjs`. If it fails, ask the user before recording again, because recording costs model tokens.

## Migration Plan

1. Ship the new template, the init migration and the checker change.
2. Re-run init in this repo, accept the migration, and commit the moved table in this change.
3. Copies of the three reference projects are re-run in the final end-to-end run of issue 172, which checks that only the intended diffs appear.

Rollback is a revert of the change. A migrated table outside the markers still passes the old checker, because the checker reads rows anywhere.
