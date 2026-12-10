# Design

## Context

The lexicon is one file per backlog today, `<backlog>/lexicon.csv`, with its suggestions in `<backlog>/lexicon/lexicon-suggestions.csv`. Shared logic maps (backlog, kind) to a file in `viewer/shared/storage/backlog-paths.ts` (`KIND_FILES`), the server's file API serves every kind by backlog name, and the frontend reaches each kind with `createFileStore(kind)`. The skills reach the files through the generated copy of `backlog-paths` in `toolkit/skills/*/lib/`, as `backlogFile(dataDir, name, 'lexicon')`. Creating a backlog writes the lexicon and suggestions files as starting files (`viewer/backend/storage/starting-files.ts`).

This is Change 1 of issue #178. Changes 2 and 3 (review, explore and propose across backlogs) rely on one lexicon so a moved story meets the same terms.

## Goals / Non-Goals

**Goals:**
- One lexicon and one suggestions file per data folder, used by the viewer and every story skill.
- A one-off merge that lists every term two backlogs define differently and writes nothing until the user has picked a version of each.
- No reader of a per-backlog lexicon file, except the merge.

**Non-Goals:**
- Per-backlog additions on top of the shared lexicon (rejected in the issue).
- A merge from the command line or from a skill. The merge runs in the viewer only.
- Moving, linking or deleting stories across backlogs (Changes 2 and 3).

## Decisions

### Where the shared files live (open question of the issue)
`<data folder>/lexicon.csv`, the default the issue names, and `<data folder>/lexicon-suggestions.csv` beside it. A flat file next to the backlog folders keeps the paths short and cannot collide with a backlog folder: a backlog is a folder that holds `user-stories.csv`, and a file is never listed as one. A `lexicon/` folder at the top level was rejected because a backlog named `lexicon` would then share a folder with the suggestions.

`backlog-paths.ts` gains `lexiconFile(dataDir)` and `lexiconSuggestionsFile(dataDir)`, and the kinds `lexicon` and `lexicon-suggestions` leave `KIND_FILES` and `BacklogKind`. Removing the kinds makes the type check point at every caller that still uses them, which is how the change finds them all. Two constants, `LEGACY_LEXICON` (`lexicon.csv`) and `LEGACY_LEXICON_SUGGESTIONS` (`lexicon/lexicon-suggestions.csv`), name the per-backlog files for the merge, and `legacyLexiconFiles(dataDir)` lists the ones that exist.

### What the merge does with two definitions of one term (open question of the issue)
The user picks one whole version of the term (definition, part of, avoid, notes and unknown cells together). The merge does not combine fields or let the user type a new definition in the panel: picking keeps the panel simple and leaves every version the user can see as a real row from a real backlog. A user who wants a new wording picks the closest version and edits it in the Lexicon tab right after.

Two versions differ when Definition, Part of or Notes differ after trimming and collapsing white space, or when the Avoid lists differ as sets ignoring case and order. A difference only in name case or only in an unknown column is not a conflict, because neither changes what the term means; the first source's version wins. Rule problems the merged lexicon will have (a missing parent, a cycle, an avoided word that another backlog defines as a term) are listed as warnings and do not block, because the term rules already say an old problem does not block saving; the user fixes them in the tab afterwards.

### The merge runs in the viewer, through a plan and an apply
`viewer/shared/lexicon/lexicon-merge.ts` holds the pure logic: `planMerge(sources, suggestionSources, existingSuggestions)` returns the conflicts, counts, warnings and a fingerprint of the source texts, and `applyMerge(plan inputs, choices)` returns the two file texts or the list of unsettled terms. The backend reads the files and writes them:
- `GET /api/lexicon/merge` answers `{ waiting: boolean, plan }` and writes nothing.
- `POST /api/lexicon/merge` with `{ fingerprint, choices: { <term key>: <version index> } }` rebuilds the plan, refuses with 409 when the fingerprint differs or a conflict has no valid choice, and otherwise writes `lexicon.csv` and `lexicon-suggestions.csv` (each with the existing atomic write), then renames each merged source to its `.merged` name.

The fingerprint check is what "sources changed" means: the user decided against the versions they saw, so a change underneath must not be merged silently.

Renaming the sources, not deleting them, keeps the originals for the user and ends the waiting state. A rerun after a partial failure is safe: the shared lexicon is then one of the sources, the already merged terms are equal to it, and an identical suggestion row is skipped.

### The Lexicon tab while the merge waits
The tab asks `GET /api/lexicon/merge` when it opens. While `waiting` is true it shows only the merge panel: each conflict as a group of radio choices, one per version, showing its fields and the backlogs that hold it; the warnings; the counts; and a Merge button enabled once every conflict has a choice. Blocking edits while waiting avoids a term saved to the shared file being met by a different version in the merge.

### Viewer routes for the shared files
`GET` and `PUT /api/lexicon` and `/api/lexicon-suggestions` read and write the two files. A missing file reads as an empty text. `PUT` creates a missing file, unlike the kind API's `PUT`, because the shared file has no backlog that could have created it. Both writes count as busy, like the other writes, so a switch of data folder cannot land in the middle. The frontend gets `lexiconStore` and `lexiconSuggestionsStore` in `viewer/frontend/src/shared/api/files.ts` with `read()` and `write(text)`, and `useLexicon` and `useLexiconSuggestions` stop following the open backlog for their file (they still reload when the data folder changes).

### The skills keep their backlog argument
`write-lexicon.mjs`, `suggest-lexicon.mjs`, `read-story-context.mjs` and `read-backlog.mjs` keep `<backlog name>` as their first argument: the skills always work on one backlog, the scripts still check it exists, and every SKILL.md already passes it. Only the lexicon path changes. Dropping the argument would touch every instruction for no gain in this change.

The two writers refuse while `legacyLexiconFiles(dataDir)` is not empty, with a message that names the Lexicon tab's merge. The readers keep working and print one line saying the merge waits, so a review is not blocked by it.

### The files table
`plans-files.ts` gets two rows whose path starts with `<data folder>/` (`lexicon.csv` committed, `lexicon-suggestions.csv` local) and loses the two per-backlog rows. `gitignoreBlock` re-includes `!${base}/lexicon.csv` before the backlog-level lines, and `plans-files.md` mirrors the rows. The test that keeps the two equal stays as it is.

## Risks / Trade-offs

- [An existing data folder shows an empty lexicon until the merge runs] → the Lexicon tab shows the merge panel at once, so the user cannot miss it, and the readers print that the merge waits.
- [A user who never opens the viewer cannot merge] → the writers' refusal names the Lexicon tab; a command-line merge is left out until a real need shows up.
- [Removing the kinds breaks an older frontend build against a newer server] → the viewer is built and served together; no outside client uses the kinds.
- [Picking a whole version loses a good field of the other version] → the other version stays in the renamed `.merged` file, and the user can copy from it.

## Migration Plan

An existing data folder needs the merge before the shared lexicon is used. The merge is offered as soon as the viewer opens the Lexicon tab and is safe to run again. The older layout migration (`migrateOlderLayout`) still copies `lexicons/<name>.csv` to `<name>/lexicon.csv`, which the merge then picks up, so the two migrations chain. Rollback: the `.merged` files hold the originals byte for byte.

## Open Questions

None left for this change. The issue's question on how review picks a `move` target belongs to Change 2.
