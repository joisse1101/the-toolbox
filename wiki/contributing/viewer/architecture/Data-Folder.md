# Data Folder

The data folder holds the backlog files the portal edits and the story skills write. It is private to the user. The default is `viewer/data/`, which is git-ignored for that reason. The project config's `dataDir` can name another folder, and its `codeBase` makes it `<codeBase>/.plans/`, which has the same layout. Everything below applies to whichever folder is served.

## Layout

There is one folder per backlog, `<backlog>/`. A folder is a backlog when it holds `user-stories.csv`. Backlogs are named without `.csv` everywhere. `logs` is reserved and cannot be a backlog name, because earlier versions kept a `logs/` folder there.

Inside a backlog folder (paths are relative to that folder, so they are shown as a block and not as repo paths):

```
user-stories.csv                    kind backlog
user-stories/review.csv             kind review (with review.decided beside it)
user-stories/proposals.csv          kind proposals
backlog.json                        the backlog's initials, not a kind
slices/<slice>/                     not a kind
slices/archived/<slice>/            not a kind (an archived slice: ARCHIVED.md and source.json)
context-map.json, context-map.md    not a kind
designs.json                        not a kind (maps each canvas name to its FigCraft file, or to the claude.ai link of an old canvas; local, git-ignored)
design-index.csv                    kind design-index (the story index of a design)
```

Slices, the context map, `designs.json` and `backlog.json` are not kinds, so the portal's file API cannot read or write them as files. The server reads and writes `backlog.json` itself. Of a slice it only reads whether `ARCHIVED.md` and `tasks.md` exist, and the text of `source.json`, for the [built stories route](Portal.md#built-stories-route).

## The shared lexicon

Every backlog of a data folder shares one lexicon, so a term means the same thing in each backlog and a story moved between backlogs meets the same terms. Two files sit directly in the data folder, beside the backlog folders:

```
lexicon.csv                  the defined terms (committed)
lexicon-suggestions.csv      suggested renames, deletes and edits of terms (local)
```

`lexiconFile(dataDir)` and `lexiconSuggestionsFile(dataDir)` in `viewer/shared/storage/backlog-paths.ts` build the two paths. Neither file makes a folder a backlog, and creating a backlog never creates or changes them. The portal's Lexicon tab and every story skill read and write only these two files.

Earlier versions kept `<backlog>/lexicon.csv` and `<backlog>/lexicon/lexicon-suggestions.csv` in each backlog folder. While any backlog folder still holds one, the data folder waits for the merge: the Lexicon tab shows the merge panel in place of the terms (see [Viewer Guide](../../../user-guide/viewer/Viewer-Guide.md#lexicon-tab)), the skills' lexicon writers refuse to write, and their readers print one line that the merge waits. `legacyLexiconFiles(dataDir)` lists the files that wait. The merge is the only reader of a per-backlog lexicon file.

The merge reads the data folder's `lexicon.csv`, when it exists, and each backlog's `lexicon.csv`, the backlogs sorted by name. Two terms are the same when their names match ignoring case. Two versions differ when Definition, Part of or Notes differ after trimming white space, or when the Avoid lists differ as sets. A difference only in name case or in an unknown column is no conflict, and the first source's version is kept. For each conflict the user picks one whole version, and the merge writes nothing until every conflict has a choice and the files are still the ones the plan was built from. It then writes both shared files, appends the per-backlog suggestion rows (skipping a row equal to one already there), and renames each merged source to `<backlog>/lexicon.merged.csv` or `<backlog>/lexicon/lexicon-suggestions.merged.csv`, which keeps the originals and ends the wait. A merge run again after a failed rename gives the same result. The pure logic is `viewer/shared/lexicon/lexicon-merge.ts`, and `viewer/backend/storage/lexicon-merge-files.ts` reads, writes and renames the files.

## Lifecycle of each file

Each file under a backlog folder has one lifecycle: `committed` (belongs in git), `local` (stays on the machine, ignored), `user decides` (untracked until the user commits it) or `removed by archive` (deleted when `/jois-code:archive` runs, after `ARCHIVED.md` holds its summary and after a [local backup](#backup-of-removed-working-files)). The table that gives each path, its writer and its lifecycle is [the plans-files guideline](../../../../viewer/shared/guidelines/plans-files.md). The same rows are data in `viewer/shared/skill-support/plans-files.ts`, and `viewer/test/shared/plans-files-guideline.test.ts` fails when the two differ.

In short, the data folder's `lexicon.csv`, the backlog's CSVs, `backlog.json`, the context map, `design-index.csv`, `ARCHIVED.md`, `source.json` (both in `slices/<slice>/` and in `slices/archived/<slice>/`) and a slice's `designs/` folder are committed (the folder, with everything in it, is also removed by archive). A slice's `source.json` records its scope and, for each story, the ID, Title, hash, Epic and Feature, plus `issues` (the URLs of the story's `Source issue:` Notes lines; left out when there are none). The slice writer computes `issues` from the backlog and the read script refreshes it, so a Notes change never makes a slice stale. `designs.json` and `design-index.csv` are written by `jois-story-design`: the first maps each canvas name to its claude.ai link and holds the scope of each design, and the second holds one row per acceptance criterion of each designed story. Committed files hold only the short canvas name, unique across the data folder. `designs.json` is local and git-ignored, so nobody gets artifact links from the repo. A project that already tracks it runs `git rm --cached <path>/designs.json` once, itself, and links already in git history stay there. Archive keeps both files. The proposals, review files and the data folder's `lexicon-suggestions.csv` are local. A slice's `UC-<slice>.md` and `tasks.md` are the user's to decide, and its `review.md`, `validation.md`, `validation.partial.md`, `decisions.md` (the log of choices `/jois-code:run` made without asking) and `review-comments.md` (the sorted review comments of `/jois-code:triage`, which apply's fix mode marks `fixed`) are local. Its `designs/` folder is described under [Design screens of a slice](#design-screens-of-a-slice). `/jois-code:archive` removes all of those working files in the same run that writes `ARCHIVED.md`, after backing them up.

The `.gitignore` block that matches the table is printed by `toolkit/skills/jois-story-plan/print-gitignore.mjs`, and by each skill's `init-plans.mjs` when it creates `.plans`. It ignores the contents of each folder, and re-includes the files and folders that are not `local`. `viewer/test/shared/plans-files-git.test.ts` checks it against real `git status` on a mock tree. Nothing writes `.gitignore`.

`slices/archived/<slice>/` is the folder of an archived slice. Its `ARCHIVED.md` and `source.json` are committed, and every other file in it is ignored. `archived` is one level deeper than an open slice, so the block has four lines of its own for it (shown for `.plans`). They come after the `slices/*/*` lines, because a later line wins:

```
!.plans/*/slices/archived/*/
.plans/*/slices/archived/*/*
!.plans/*/slices/archived/*/ARCHIVED.md
!.plans/*/slices/archived/*/source.json
```

## Design screens of a slice

`slices/<slice>/designs/` holds the design screens `jois-story-plan` saves for the slice, so apply and validate build against the planned design while the canvas changes. Each canvas the `Design` lines name has its own folder, which keeps the file names of two canvases apart and gives each its own record:

```
designs/<canvas>/<stem>.png         the picture of one screen per Design stem
designs/<canvas>/<stem>.html        a page that shows the screen and opens from disk
designs/<canvas>/<stem>.json        its texts, sizes, variables and components
designs/<canvas>/...                the images those pages use
designs/<canvas>/pack.json          the record of the pack
```

`pack.json` lists each screen with its path and the result of its check (complete, incomplete with each problem, or not checked), and every file of the pack. It holds no link, no machine path and no time. A screen with a gap is committed, and the record tells the next reader about the gap. A screen that holds a claude.ai address is not written at all.

A slice planned from a claude.ai export holds `<stem>.dc.html` screens instead, with their shared files and the canvas runtime in `_runtime/`. Those screens keep their exported names because they link to and import each other by those names. A slice planned earlier still keeps `<stem>.html` copies, with their `design-system.*` files, directly in `designs/`. Both are read as they are until a redraw.

The whole folder is committed, so the screens reach git with the plan. The `.gitignore` block re-includes `designs/` with every file and folder below it, and no line ignores `.dc.html` files. A project that added the older block still has a line that ends in `/designs/*.dc.html`. Leave it: `*` stops at `/`, so the line does not reach a canvas's folder, and it keeps raw copies that an earlier version saved directly in `designs/`, which can hold a claude.ai link, out of git. When another line of the project ignores the screens, plan prints it, and nothing edits `.gitignore`.

Unchecked: a linter or formatter of the project may pick up the packed scripts. The data folder starts with a dot by default, and a tool that does reach it should exclude `.plans/*/slices/*/designs/`.

## Backup of removed working files

`toolkit/skills/jois-story-plan/remove-working-files.mjs` backs up and deletes in one call, so no command can delete a working file without a backup. It deletes only from a slice that holds `ARCHIVED.md`, and first copies each file, those in `designs/` included, to `<git common dir>/jois-slice-backups/<backlog>/<slice>/`. The git common dir is the folder `git rev-parse --git-common-dir` names, usually `.git/`. Git never tracks or pushes it, it needs no `.gitignore` line, and all worktrees of a repository share it, so removing a worktree does not lose the backup. A new clone or another machine has no backup.

The script deletes nothing when the copy fails or the slice folder is in no git repository. A later backup writes over the files it holds and never removes an older one, so a second run with fewer files cannot lose the fuller set.

The script takes a backlog and a slice, plus at most one flag:

| Call | What it does | Exit code |
|---|---|---|
| no flag | backs up and deletes the working files, printing `deleted:` and `kept:` lines | 0, or 1 when nothing or not everything was deleted |
| `--check` | prints the same list as `would delete:` lines and changes nothing | 0, or 1 when the slice is refused |
| `--restore` | writes only the backed-up files that are missing from the slice folder, printing `restored:` and `kept:` lines | 0, or 1 when there is no backup or a file cannot be written |

A wrong argument or flag exits 2. Because a restore never writes over a file, a redrawn `tasks.md` survives it.

## Initials in backlog.json

`backlog.json` holds one setting, the backlog's initials, written as `{"initials":"B1"}`. The initials start every story ID of the backlog (`B1-IAM-0003`). Valid initials are 1 to 6 letters or digits, start with a letter and have no hyphen, and are stored in uppercase.

A backlog the server creates gets `backlog.json` at once, and a rename moves the folder, so the file and the initials stay with it. A backlog without the file, for example one made before initials existed, is given the default when it is first opened, and the file is saved then. The default is the lowest `B<n>` (n from 1) that does not clash with any sibling backlog.

The initials of one backlog must not clash with a sibling, meaning another backlog in the same data folder. A sibling clashes when it uses the same initials, ignoring case, or when one of its frozen story IDs starts with them and a hyphen. The second case is why initials that a sibling retired are still refused: its frozen IDs keep them. The check cannot see backlogs in another data folder, so two data folders can reuse the same initials.

The server writes the file atomically, to a temporary file first and then a rename, so a failed write never leaves half a file. The functions are in `viewer/shared/storage/backlog-initials.ts`.

## The older layout

The older layout had `backlogs/`, `reviews/`, `proposals/`, `lexicons/`, `lexicon-suggestions/` and `diagrams/`, with one file per backlog in each. A `repo.json` it holds is copied but no longer used. The older layout is only migrated by copy from the Settings tab and is never read as data.

## Storage modules

- `viewer/shared/storage/file-name.ts` has `validateBacklogName`, the one set of backlog-name rules. A trailing `.csv` is dropped. Separators, invalid Windows characters and the reserved name `logs` are refused.
- `viewer/shared/storage/backlog-paths.ts` is the one place that builds the path of a backlog's file from its name and a kind. It has `backlogDir`, `backlogFile`, `reviewDecidedFile`, `slicesDir` and `contextMapFiles`, plus `listBacklogs` and `detectOlderLayout`. `KIND_FILES` registers the kinds, and `PLANS_DIR` names `.plans`.
- `viewer/backend/storage/paths.ts` holds `DATA_DIR`, the folder named by `dataDir` in the project config as read at load, for short-lived scripts. `getDataDir()` and `setDataDir()` are what the server uses, so a switch takes effect at once. `legacyDataHint` says how to move data an earlier layout left in `data/` or `user-stories/`.
- `viewer/backend/storage/project-config.ts` reads, validates and saves `viewer/viewer.config.yaml`, or the file `VIEWER_CONFIG` names. `loadConfig` returns `projects` (resolved, with `.plans` applied, and a synthetic entry when the active path is not listed or there is no list) and `activeProject` (its index, matched by resolved path). `addProject` appends an entry, and the first add writes the active path into the list. `replaceActive` gives the active entry the new path without a second entry. Both keep the file's comments.
- `viewer/backend/storage/project-folders.ts` holds the folder checks, `initFolders`, `planCopy` and `planCopyToCodeBase` (read-only: the files an overwrite would replace), `copyData` and `migrateOlderLayout` that the Settings tab uses. Init creates only the data folder. Copy skips any `backups/` folder and never overwrites unless the `overwrite` option is set, and then it replaces only files present in both places. It reads each copied or overwritten file back and reports `copied`, `overwritten`, `skipped` and `failed`, plus `stopped` when a file could not be written.

## The project config

The config file is `viewer/viewer.config.yaml`. It is git-ignored, so copy `viewer/viewer.config.example.yaml` and edit it. The file `VIEWER_CONFIG` names is read instead when that variable is set. All keys are optional, and a missing file means the defaults.

- `projectName` is shown in the portal header. The default is empty.
- `dataDir` is the folder that holds the data, absolute or relative to the config file's folder. The default is `viewer/data/`, which is also used when there is no config file.
- `codeBase` is the folder of a code base you work on, absolute or relative to the config file's folder. The data folder is then `<codeBase>/.plans/`, with the layout above. You never type `.plans`.
- `projects` is an optional list of saved projects, each with one path (`codeBase` or `dataDir`) and an optional `name`. The top-level `codeBase` or `dataDir` stays the active project, so a config written before the list existed keeps working. Without a list, the active folder shows as one project, and the list is written the first time you add a project. Code older than the list refuses the key as unknown, so delete the list to roll back. `viewer/viewer.config.example.yaml` shows the shape.

A bad key or value fails naming it, and the server stops at startup with that message. A config with both `codeBase` and `dataDir` fails naming both, because the two keys name the same thing in different ways. `saveConfig` writes one and removes the other in one write, so the file never holds both.

The variables `PLANNER_DATA_DIR` and `TLT_DATA_DIR` are no longer read. If you used one, create `viewer/viewer.config.yaml` once with `dataDir` set to the same path, then remove the variable.

Committing `.plans/` is the code base owner's choice. Anyone with the code base sees a committed `.plans/`, and it stays in history. The viewer never edits `.gitignore`, so add `.plans/` there yourself to keep it private.

## Folder actions

Init creates only the data folder. Copy skips any `backups/` folder. The migration copies the older layout per backlog on request. It never changes or overwrites a file, reads each copy back and reports the files it could not match. It never deletes the old files, so remove the old folders by hand when you are satisfied. The portal shows a notice while the data folder holds the older layout.

The portal has no backup feature, and the only automatic backup is the one of [removed working files](#backup-of-removed-working-files). To keep a copy of a backlog, copy its folder or keep the data folder under version control of your own.

## Where skills find the folder

The story skills resolve the folder themselves, as described on [Story Skills Internals](Story-Skills-Internals.md). The portal's server serves the folder that the config names, as described on [Portal](Portal.md).
