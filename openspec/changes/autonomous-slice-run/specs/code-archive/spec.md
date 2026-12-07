# Spec Delta

## ADDED Requirements

### Requirement: Archive has a run mode
When `/jois-code:run` starts archive, archive SHALL run in run mode: it SHALL NOT wait for approval of the page map, a spec-change row, a diff or the known limits, and SHALL record each of those choices in the slice's `decisions.md`. Every check and refusal of archive SHALL still apply. Started by the user, archive SHALL ask as before.

#### Scenario: Run mode writes without approval
- **WHEN** archive runs in run mode on a validated slice
- **THEN** it writes the mapped pages without asking and `decisions.md` names each page and why it was chosen

#### Scenario: Run mode still refuses
- **WHEN** archive runs in run mode on a slice with an unticked task
- **THEN** it writes nothing and names the task, as it does when the user starts it

#### Scenario: Contradiction with the wiki
- **WHEN** archive in run mode finds wiki text that contradicts the slice and no spec-change row covers it
- **THEN** it stops and asks the user, because that choice has no default

### Requirement: Archive keeps the working files until the PR merges
Archive SHALL NOT delete the slice's working files when it archives, so a fix after the PR review can still run apply and validate. It SHALL remove them only in its cleanup mode.

#### Scenario: After archive
- **WHEN** archive has written the pages and `ARCHIVED.md`
- **THEN** `UC-<slice>.md`, `tasks.md`, `review.md`, `validation.md` and `decisions.md` are still in the slice folder

## MODIFIED Requirements

### Requirement: Review is recorded by the user's answer
Archive SHALL take the review status from a current `review.md` that says `Review: run`. When `review.md` does not settle it, archive SHALL ask the user whether `jois-code review` was run, in run mode as well, and SHALL record the answer in the source row. It SHALL NOT claim a review happened that neither `review.md` nor the user stated.

#### Scenario: Review not run
- **WHEN** the user answers that review was not run
- **THEN** archive records `review: not run`, warns once, and goes on only if the user says to

#### Scenario: Review file settles it
- **WHEN** the slice folder holds a current `review.md` that says `Review: run`
- **THEN** archive records `review: run` and asks nothing

### Requirement: The user approves the page map first
Archive SHALL propose which page each part of the slice goes to, using the routing table of `CLAUDE.md`, `wiki/Home.md` and the slice's spec-change rows. Started by the user, it SHALL show the full map before any diff, and SHALL write only after the user approves it. In run mode it SHALL record the map in `decisions.md` instead, and when a page already has a section on the same ground it SHALL add the part beside that section.

#### Scenario: Map shown
- **WHEN** archive has mapped the slice
- **THEN** it prints each part with its target page and asks for approval before showing a diff

#### Scenario: User changes a target
- **WHEN** the user moves a part to another page
- **THEN** archive updates the map and shows it again

#### Scenario: Map in run mode
- **WHEN** archive maps the slice in run mode
- **THEN** it asks nothing and `decisions.md` lists each part with its target page

### Requirement: Spec-change rows are applied
Archive SHALL apply each row of the slice's `## Changes to existing specs` section to the wiki page it names: add, modify or remove what the row says. Started by the user, it SHALL show each diff before it writes, and SHALL NOT apply a row the user did not approve. In run mode it SHALL apply each row without approval and record it in `decisions.md`.

#### Scenario: Modified row
- **WHEN** a row says a page is modified so that a user can have many roles
- **THEN** archive shows the diff of that page and writes it only after approval

#### Scenario: No rows
- **WHEN** the section holds `None`
- **THEN** archive applies no row and says so

#### Scenario: Row in run mode
- **WHEN** archive applies a modified row in run mode
- **THEN** it writes the page without asking and `decisions.md` names the row and the page

### Requirement: Every write is shown first and read back
Started by the user, archive SHALL show every page it creates and every diff of a page it edits before writing, and SHALL NOT overwrite text it did not show in a diff. In run mode it SHALL write without showing, because the PR shows the diffs. In both modes it SHALL write only inside the project's `wiki/` folder and SHALL read each written page back to confirm it.

#### Scenario: Diff before write
- **WHEN** a page is edited
- **THEN** the diff is shown and the user approves it before the page changes

#### Scenario: Path outside the wiki
- **WHEN** a mapped target is outside `wiki/`
- **THEN** archive refuses that target and writes nothing there

#### Scenario: Run mode reads back
- **WHEN** archive writes a page in run mode
- **THEN** it reads the page back and stops when it does not hold the drafted text

### Requirement: Archive commits only through the commit rule
Archive SHALL stage by explicit path, and archiving a slice is one concern: the wiki pages and the slice's `ARCHIVED.md` and `source.json` SHALL be staged together for one commit. On a named branch other than `main` or `master`, after the docs check passes, archive SHALL commit them without a confirmation word with the message `docs(wiki): archive <backlog>/<slice>`. On `main`, `master` or a detached HEAD it SHALL stop at the commit rule's confirmation word. It SHALL NOT push, SHALL NOT stage a file the project's `.gitignore` ignores, and SHALL end with one line that counts the pages added, replaced, unchanged and skipped.

#### Scenario: Commits on a feature branch
- **WHEN** the pages are written and checked on branch `feat/streaks`
- **THEN** archive stages the wiki pages, `ARCHIVED.md` and `source.json` by explicit path, commits them once, prints the short hash and message, and pushes nothing

#### Scenario: Ends at the word
- **WHEN** the pages are written and checked on `main`
- **THEN** archive stages the same paths, prints the staged summary and the proposed message, names one confirmation word and ends its turn

#### Scenario: Slice record ignored by git
- **WHEN** the project's `.gitignore` ignores `ARCHIVED.md`
- **THEN** archive stages only the wiki pages and says the slice record stays local

#### Scenario: Hook rejects the commit
- **WHEN** a pre-commit hook rejects archive's commit
- **THEN** archive stops and reports the rejection, and does not retry or use `--no-verify`

### Requirement: The slice is reduced to its record
Archive's cleanup mode SHALL reduce a slice only when its PR has merged, which it SHALL take as `origin/<default branch>` holding the slice's `ARCHIVED.md` after a fetch, or as the user's answer when git ignores `ARCHIVED.md`. It SHALL delete the working files present (`UC-<slice>.md`, `tasks.md`, `review.md`, `validation.md`, `validation.partial.md`, `decisions.md`) after the user picks "Delete them", saying first when any is untracked. It SHALL keep `ARCHIVED.md`, `source.json` and any other file, and SHALL NOT edit a story.

#### Scenario: PR not merged yet
- **WHEN** cleanup runs on a slice whose `ARCHIVED.md` is not on `origin/main`
- **THEN** it deletes nothing and says the slice's PR has not merged

#### Scenario: Merge cannot be detected
- **WHEN** the project's `.gitignore` ignores `ARCHIVED.md`, so `origin/main` can never hold it
- **THEN** cleanup says the merge cannot be detected, asks once whether the slice's PR has merged, and deletes nothing on "No"

#### Scenario: Files untracked
- **WHEN** the slice folder has never been committed
- **THEN** the question says the delete is permanent, and on "Delete them" only `ARCHIVED.md` and `source.json` remain

#### Scenario: Files tracked
- **WHEN** the working files are tracked by git and cleanup runs on branch `feat/next`
- **THEN** on "Delete them" it stages the deletions by explicit path and commits them as `chore(plans): reduce archived slice <backlog>/<slice>` without a confirmation word

#### Scenario: Cleanup on main
- **WHEN** cleanup deletes tracked files while on `main`
- **THEN** it stages the deletions, names a confirmation word and ends its turn

#### Scenario: User keeps the files
- **WHEN** the user picks "Keep them"
- **THEN** cleanup deletes nothing, and a later run offers the delete again

#### Scenario: An unknown file in the folder
- **WHEN** the slice folder holds a file not in the list, such as `notes.md`
- **THEN** cleanup names it, keeps it, and does not delete it

### Requirement: Review facts the wiki lacks are offered before the record
Before it writes `ARCHIVED.md`, archive SHALL show the known, not fixed and not fixed by design lines of `review.md` and the `could not test` claims of `validation.md`, and ask once whether to add them as a `### Known limits` section in the slice's block of `design.md` or keep them only in `ARCHIVED.md`. In run mode it SHALL keep them only in `ARCHIVED.md` and record that in `decisions.md`. It SHALL skip a line the wiki already states, found by meaning and not by exact text: it searches `wiki/` for the line's key terms, reads the section around each hit, and counts the line as stated when that section says the same fact in any words. It SHALL record the wiki page and heading that state each such line, and show the section as a diff before writing.

#### Scenario: Known line the wiki already states (reworded)
- **WHEN** a known, not fixed line of `review.md` states a fact that a wiki section already states in other words
- **THEN** archive does not offer it, and `ARCHIVED.md` holds a link to that wiki section instead of the line

#### Scenario: Nothing to carry
- **WHEN** both lists say `none` and no claim is `could not test`
- **THEN** archive asks nothing and goes on to write `ARCHIVED.md`

#### Scenario: User adds the section
- **WHEN** the user picks "Add to the wiki"
- **THEN** archive shows the `### Known limits` diff, writes it after the user approves it, reruns the docs check, and links it from `ARCHIVED.md`

#### Scenario: Run mode keeps the lines in the record
- **WHEN** archive in run mode has a known, not fixed line the wiki does not state
- **THEN** it writes the line into `ARCHIVED.md`, changes no wiki page for it, and records the choice in `decisions.md`

## RENAMED Requirements

- FROM: `### Requirement: Review facts the wiki lacks are offered before the delete`
- TO: `### Requirement: Review facts the wiki lacks are offered before the record`
