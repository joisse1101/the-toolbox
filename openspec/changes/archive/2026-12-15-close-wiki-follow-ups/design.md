# Design

## Context

See proposal.md, Why. `archive.md` is a prompt that a model follows, so the rule has to be one a model applies the same way on every run. In the end-to-end run, two headless reruns of the same slice split: one rewrote the `## Sources` row's `Commit` cell and committed it alone, and the other left the row alone and committed nothing. Both rewrote `ARCHIVED.md`, which git ignored in those mocks but which a project that tracks its slice folder would commit.

## Goals / Non-Goals

**Goals:**

- A rerun with nothing to change writes nothing, commits nothing and says so in one fixed line.
- The rule is decided once, at one point of the run, from facts the model can observe.

**Non-Goals:**

- Changing what a first run writes or commits.
- Changing `/jois-init:docs`, whose step 6 already states the migration rule for hand lines.

## Decisions

### Decide late, from what the run wrote

The rerun drafts the source row with the `Date` and `Commit` it already has, and step 8 sets the two cells once, after 8a, only when the run wrote a page, a glossary entry, a navigation edit or a known-limits section. The alternative, "keep the cells when no other edit changes any page", asks the model to predict the run's outcome while it drafts the row, and run mode writes page by page, which is the likely cause of the split. "Did this run write a file" is observable at step 8. The trigger is the whole run and not the slice's own text on `design.md`, because the row records the commit at which the slice was last folded into the wiki, whichever page changed.

### Leave `ARCHIVED.md` untouched, guarded by two commits

An unchanged rerun leaves `ARCHIVED.md` as it is. A redraft is not compared, because its Pages table would read "already applied" where it read "block added" and its known-limit lists depend on a judgement by meaning, so a redraft always differs. Instead the rerun counts as unchanged only when `ARCHIVED.md` already names the `Tested commit` of `validation.md` and the `Reviewed commit` of `review.md`. A rerun after a code fix and a new validation, with no wiki change, therefore still writes and commits the record, while the row keeps its cells.

### Guard stranded work with git status

An earlier run may have written the pages and `ARCHIVED.md` and then stopped at a confirmation word or a rejected hook. The next run would see every page already right and call it unchanged, so the work would never be committed. The rerun is unchanged only when `git status --porcelain` on each mapped page, `ARCHIVED.md` and `source.json` prints nothing. Otherwise it goes on to 8b and 8c with the row as it is.

### One fixed report line

The unchanged rerun ends with `Unchanged: nothing to archive. Pages added 0, replaced 0, unchanged <n>, skipped 0.`, which mirrors step 3's `Nothing archived: ...` line, so both no-op endings read alike. Run mode adds its `archive done` line as before.

## Risks / Trade-offs

- [A model still stamps the row early] → Step 7 says to draft with the existing cells and names step 8 as the only place that sets them, and tests pin both sentences.
- [The row's `Commit` now means the last archive that changed the wiki, not the last archive run] → The Resuming section says so.

## Migration Plan

None. The rule applies from the next rerun, and a row already stamped by an earlier rerun stays as it is.
