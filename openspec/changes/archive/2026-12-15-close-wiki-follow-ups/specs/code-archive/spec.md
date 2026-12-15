## MODIFIED Requirements

### Requirement: A rerun replaces in place
Rerunning archive for the same slice SHALL replace that slice's marked sections and its source row in place, and SHALL NOT add a second copy. On a rerun the source row SHALL keep its `Date` and `Commit` cells unless the run writes a page, a glossary entry, a navigation edit or a known-limits section; only then SHALL archive set them to today and to `git rev-parse HEAD`. Text outside the marked sections SHALL stay as it is, except that archive MAY append rows to the `## Current design` table as the append-only requirement says. A slice block is history that only archive writes. A slice whose folder holds `ARCHIVED.md` and no `tasks.md` has been reduced to its record and SHALL NOT be archived again: archive SHALL say it was archived on the date `ARCHIVED.md` names and SHALL write nothing.

#### Scenario: Second run
- **WHEN** a slice already archived is archived again after a redraw
- **THEN** its sections and row are replaced and the page holds one copy

#### Scenario: Current design untouched by the block replace
- **WHEN** a slice already archived is archived again
- **THEN** no existing line of the `## Current design` section changes

#### Scenario: Slice already reduced
- **WHEN** archive is run on a slice whose folder holds only `ARCHIVED.md` and `source.json`
- **THEN** archive says the slice was archived on the date in `ARCHIVED.md`, that its working files are gone, and writes nothing

#### Scenario: Rerun with nothing to change
- **WHEN** a slice already archived is archived again, every page is already right, nothing is refused or skipped, `ARCHIVED.md` already names the tested commit of `validation.md` and the reviewed commit of `review.md`, and git reports no uncommitted change on the archive's own paths
- **THEN** archive writes no page, leaves the source row and `ARCHIVED.md` as they are, stages and commits nothing, and ends with `Unchanged: nothing to archive. Pages added 0, replaced 0, unchanged <n>, skipped 0.`

#### Scenario: Rerun that changes a page
- **WHEN** a rerun writes any page, such as one new row on `overview.md`
- **THEN** archive sets the slice's source row `Date` to today and `Commit` to `git rev-parse HEAD`, writes `ARCHIVED.md` and commits as on a first run

#### Scenario: Rerun after a new validation
- **WHEN** a rerun writes no page and `ARCHIVED.md` names an older tested commit than `validation.md`
- **THEN** archive rewrites `ARCHIVED.md`, leaves the source row as it is, and commits the record alone

#### Scenario: Review not run
- **WHEN** a rerun finds nothing to change and `review.md` is missing or says `Review: not run`, and `ARCHIVED.md` says `not run`
- **THEN** the review condition holds and the rerun is unchanged

### Requirement: Archive commits only through the commit rule
Archive SHALL stage by explicit path, and archiving a slice is one concern: the wiki pages, the root `CLAUDE.md` when archive added a routing row to it, and the slice's `ARCHIVED.md` and `source.json` SHALL be staged together for one commit. On a named branch other than `main` or `master`, after the docs check passes, archive SHALL commit them without a confirmation word with the message `docs(wiki): archive <backlog>/<slice>`. On `main`, `master` or a detached HEAD it SHALL stop at the commit rule's confirmation word. It SHALL NOT push, SHALL NOT stage a file the project's `.gitignore` ignores, and SHALL end with one line that counts the pages added, replaced, unchanged and skipped.

#### Scenario: Commits on a feature branch
- **WHEN** the pages are written and checked on branch `feat/streaks`
- **THEN** archive stages the wiki pages, `ARCHIVED.md` and `source.json` by explicit path, commits them once, prints the short hash and message, and pushes nothing

#### Scenario: Routing row in the same commit
- **WHEN** archive added a routing row to the root `CLAUDE.md`
- **THEN** `CLAUDE.md` is staged by explicit path in the same commit as the wiki pages

#### Scenario: Ends at the word
- **WHEN** the pages are written and checked on `main`
- **THEN** archive stages the same paths, prints the staged summary and the proposed message, names one confirmation word and ends its turn

#### Scenario: Slice record ignored by git
- **WHEN** the project's `.gitignore` ignores `ARCHIVED.md`
- **THEN** archive stages only the wiki pages and says the slice record stays local

#### Scenario: Hook rejects the commit
- **WHEN** a pre-commit hook rejects archive's commit
- **THEN** archive stops and reports the rejection, and does not retry or use `--no-verify`

#### Scenario: Unchanged rerun commits nothing
- **WHEN** a rerun finds nothing to change, as the rerun requirement defines it
- **THEN** archive stages nothing, makes no commit, names no confirmation word and pushes nothing
