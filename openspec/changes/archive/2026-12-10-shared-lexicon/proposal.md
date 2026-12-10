# Proposal

## Why

Each backlog has its own `lexicon.csv`, so one term can mean different things in two backlogs of the same data folder, and a story moved between backlogs meets a different set of terms. Issue #178 makes the story skills work across backlogs; one lexicon for the whole data folder is its first step (Change 1 of 3).

## What Changes

- **BREAKING** The lexicon moves from `<backlog>/lexicon.csv` to one file, `<data folder>/lexicon.csv`. The viewer's Lexicon tab and every story skill read and write only that file. No per-backlog lexicon file is read as a lexicon.
- **BREAKING** The lexicon suggestions move from `<backlog>/lexicon/lexicon-suggestions.csv` to one file, `<data folder>/lexicon-suggestions.csv`.
- The file API drops the kinds `lexicon` and `lexicon-suggestions`; the viewer reaches the two data-folder files through their own routes.
- Creating a backlog no longer creates a lexicon or a suggestions file in it.
- A one-off merge combines the per-backlog lexicon and suggestions files of an existing data folder. It lists every term that two backlogs define differently, and writes nothing until the user has picked one version of each. It runs from the Lexicon tab, which shows it while any per-backlog file is left. After it writes, it renames each merged per-backlog file so it is not offered again.
- The skills' lexicon writers (`write-lexicon.mjs`, `suggest-lexicon.mjs`) refuse to write while per-backlog files wait for the merge, and the readers say that the merge is waiting.
- The table of files under the data folder (`plans-files`) and the printed `.gitignore` block cover the two data-folder files.

## Capabilities

### New Capabilities
- `lexicon-merge`: the one-off merge of per-backlog lexicon and suggestions files into the data folder's files, with the conflicts the user settles first.

### Modified Capabilities
- `backlog-lexicon`: the lexicon is one file per data folder, not per backlog.
- `lexicon-suggestions`: the suggestions file is one file per data folder.
- `backlog-folder-layout`: a backlog folder no longer holds lexicon files; the data folder holds the two shared files; the file API kinds shrink to four.
- `lexicon-writer`: the writer targets the data folder's lexicon.
- `plans-file-lifecycle`: the table lists the files at the data folder's top level too.

## Impact

- Shared logic: `viewer/shared/storage/backlog-paths.ts` (new data-folder paths, kinds), a new pure merge module under `viewer/shared/lexicon/`, `viewer/shared/skill-support/plans-files.ts` and `viewer/shared/guidelines/plans-files.md`. The skill copies are regenerated with `viewer/scripts/sync-skill-logic.ts`.
- Backend: `viewer/backend/server.ts` (lexicon, suggestions and merge routes), `viewer/backend/storage/starting-files.ts`.
- Frontend: `viewer/frontend/src/shared/api/files.ts`, the Lexicon feature (`useLexicon.ts`, `useLexiconSuggestions.ts`, `LexiconTab.tsx`, a merge panel).
- Skills: `jois-story-propose` (`write-lexicon.mjs`, `suggest-lexicon.mjs`, `read-story-context.mjs`), `jois-story-explore` (`read-story-context.mjs`), `jois-story-review` (`read-backlog.mjs`), and every SKILL.md and reference that names `<backlog>/lexicon.csv`.
- Data folders: an existing data folder keeps working for stories, but its lexicon is empty in the viewer until the merge runs.
- Wiki: `wiki/viewer/` pages on the data folder, the portal and the story skills.
