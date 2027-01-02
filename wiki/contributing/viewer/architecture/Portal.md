# Portal

This page covers the viewer's server and web app, which hold two tools. The backlog portal shows and edits the backlog files in the data folder (see [Data Folder](Data-Folder.md)), and the story skills write suggestions, proposals and lexicon terms into the same files, so the portal and the skills meet only in those files. The [Document editor](#the-document-editor) shows the Markdown reports of a linked folder. It only reads the reports, keeps the comments on them in a file beside them, keeps the values of their placeholders in the browser, and has Pandoc and LibreOffice [make a Word or PDF file](#making-a-file-from-a-report) of one.

## The server

`viewer/backend/server.ts` uses only Node built-ins (no Express). It serves `viewer/frontend/dist/`, a small CSV file API and the [Document editor routes](#document-editor-routes).

### One address for pages

The server listens on `127.0.0.1` and accepts the hosts `localhost` and `127.0.0.1`; any other Host answers `403`. The browser keeps what a page stores per address, so pages open on `localhost` only, which is what `npm start` opens. A `GET` or `HEAD` for a page address on `127.0.0.1` answers `302` to `http://localhost`, with the port of the request's Host header and the same path and query, and `Cache-Control: no-store`, so the browser does not remember the redirect. It comes before the check that the app is built. The API and built files are not redirected, so a script that calls the API keeps working.

Another port, whether `PORT` names it or the server picked it, and the Vite development server (port 5173 or a later one) are other addresses to the browser, so each keeps its own stored data.

### The port

The process that listens chooses the port, so nothing can take it between the choice and the use. `viewer/backend/listen.ts` holds the choice, and `server.ts` calls it only when it runs as the program.

With `PORT` unset or empty, the server tries ports 3000 to 3019 in order and then asks the system for any free port. Counting up means that repeated clashes land on the same few addresses, where the browser finds what it stored there. With `PORT` set, only that port is tried, and a value that is not a whole number from 1 to 65535 stops the server, because another address was not asked for.

A port counts as taken when another program accepts a connection on it at `127.0.0.1` or `::1` within 500 ms, or when listening on it at `127.0.0.1` fails with `EADDRINUSE` or `EACCES` (Windows reserves some port ranges). The connection check is needed because listening on `127.0.0.1` can succeed beside a program that listens on all addresses, which `localhost` in a browser could then reach. Any other listen error stops the server.

Once it listens, the server prints its address, and says that port 3000 is in use when that is why it took another one. A process that started it with a Node message channel is also sent `{ port }`, so it does not have to work the port out or read it from the printed text; `viewer/scripts/start.ts` does this, and waits for the message before it starts Vite or opens the browser. When the server cannot listen, it prints `Cannot start:` with the reason and exits with code 1.

A second start does not look for a running copy and does not stop one. Two copies can therefore serve the same data folder, and then the last save of a file wins, because the file API has no version check. The same is true of two browser tabs.

### File API

`STORES` at the top of the file is an allow-list of the four kinds defined in `viewer/shared/storage/backlog-paths.ts`:

- `backlog`
- `review` (review suggestions)
- `proposals` (proposed stories not yet in the backlog)
- `design-index` (the story index of a design)

The API is `/api/<kind>/<backlog name>`. The name carries no `.csv`, and the server resolves it to the kind's fixed file in the backlog's folder under the current data folder. `list` returns the backlog folders, create makes the folder with the three empty starting files and a `backlog.json` holding the default initials (numbered on a name conflict; the folder is removed if `backlog.json` cannot be written) and rename renames the folder, so the initials stay. A read of kind `backlog` also returns `initials`, and a backlog without `backlog.json` is given the default, which is saved on that first read. `PATCH /api/backlog/files/<name>` with `{ "initials": "OPS" }` changes the initials: the value is validated (`400` with the rule when invalid), uppercased and refused with `409` (`initials-taken`) when a sibling backlog uses it or holds a frozen ID that starts with it, and the message names that sibling. The check covers the data folder being served only. The rules and the file are described in [Data Folder](Data-Folder.md). A read of `proposals`, `design-index` or `review` for a backlog whose folder exists but whose file does not answers `200` with empty content, because the browser logs every failed request; the client treats that empty text as no file. A read for a backlog whose folder is missing, and every write to a missing file, still answers `404`. Slices, `logs` and everything else are not kinds, so the file API cannot reach them. The portal learns what is built from the [built stories route](#built-stories-route).

The data folder's shared lexicon has its own routes, which name no backlog (see [Data Folder](Data-Folder.md#the-shared-lexicon)). `GET` and `PUT /api/lexicon` and `/api/lexicon-suggestions` read and write the two shared files; a missing file reads as empty, and `PUT` creates it. `GET /api/lexicon/merge` answers whether the merge waits, the files that wait and the merge plan, and writes nothing. `POST /api/lexicon/merge` with `{ fingerprint, choices }` writes the merge, or answers `409` naming each unsettled term, or saying the files changed since the plan. The frontend reaches them through `lexiconStore`, `lexiconSuggestionsStore`, `lexiconMergePlan` and `lexiconMerge` in `viewer/frontend/src/shared/api/files.ts`.

### Built stories route

`GET /api/built-stories/<backlog name>` answers which stories the finished slices of one backlog list. The reply is `{ stories: [{ id, title }], unreadable: [<slice>] }` (the `BuiltStoriesReply` type in `viewer/shared/types.ts`), and `viewer/backend/storage/built-stories.ts` builds it.

| Reply field | Holds |
|---|---|
| `stories` | The stories that a finished slice lists and no unfinished one, matched by ID and title, each once |
| `unreadable` | The folder names of the finished slices whose `source.json` cannot be read or parsed, or has no list of stories that each have an ID and a title |

| Request | Answer |
|---|---|
| A backlog with no `slices` folder | `200` with both lists empty |
| A name that is not a valid backlog name | `400` |
| A backlog with no `user-stories.csv`, or a path that goes on after the name | `404` |
| Any method but `GET` | `405` |
| A `slices` folder that cannot be listed | `500`, or `423` when it is locked |

A slice is finished when its folder holds `ARCHIVED.md` and no `tasks.md`, whether it is in `slices/<slice>/` or `slices/archived/<slice>/`, so a restored or replanned slice is not finished. A folder with none of `source.json`, `tasks.md` and `ARCHIVED.md` is a leftover of a git pull and is ignored. An unfinished slice with no readable `source.json` is ignored without a message, because it could only keep a story at not built.

Slices are not a kind of the file API, because a kind opens its files to reads and writes, and the browser would need one request per slice. The route only reads and names no file of a slice. The backlog holds no column for what is built: that would copy a fact the folders already hold and be wrong after a restore.

### Relink route

`POST /api/relink` follows changed story IDs into the other backlogs of the data folder, so their `Depends On` links and open review rows keep pointing at the right stories. It needs the same-origin header and takes `{ from, changes, only? }`:

- `from` names the backlog whose IDs changed. It is never written.
- `changes` maps each old ID to its new ID, or to `""` when the story was deleted.
- `only` is an optional list of backlog names that limits the update, which lets a client retry only the backlogs that failed.

The body is checked at entry and a bad shape, an unknown backlog or an empty `from` answers `400` (`refused`). For each other backlog the server rewrites its stories file (`user-stories.csv`), its `proposals.csv` and its `review.csv` (the last two sit in the backlog's `user-stories` folder) with `relinkBacklogText`, `relinkProposalsText` and `relinkReviewText` from `viewer/shared/backlog/relink-text.ts`. A missing proposals or review file is skipped and never created, and a file whose text does not change is not written. Each write goes to a temp file beside the target and is renamed over it, and the temp file is removed when that fails. The route counts as a write for the busy lock, so a switch of data folder is refused while it runs.

The reply is `{ updated, failed }` (the `RelinkReply` type in `viewer/shared/types.ts`). `updated` lists the backlogs where at least one file was written. `failed` holds one `{ name, file, message }` per file that could not be read, rewritten or written, for example a file open in Excel or a review file that does not parse. A failed file does not stop the other files or backlogs. Empty `changes` answers `{ updated: [], failed: [] }` without reading any file.

### Document editor routes

The Document editor reads the Markdown reports of one folder that the user links. The linked folder is the optional `docsFolder` key of the viewer config (`viewer/viewer.config.yaml`): an absolute path, unlike `dataDir` and `codeBase`, which may be relative to the config file. It is saved through `saveConfig`, so the user's comments stay, and linking changes no other key. Code from before the key existed refuses it as unknown, so going back means deleting the line.

| Route | Answer |
| --- | --- |
| `GET /api/docs` | `{ folder, status, reports }` (`DocsReply` in `viewer/shared/types.ts`). `folder` is `null` when none is linked, `status` is `unlinked`, `ok` or `unreadable`, and `reports` is a list of `{ name, stamp }`. `stamp` is made of the file's size and time of change, so a new one says that the file changed. |
| `PUT /api/docs/folder` | Takes `{ dir }`, checks it, saves its real path and answers as `GET /api/docs`. It needs the same-origin header (`403` without it). |
| `GET /api/docs/reports/<name>` | `{ name, content }` (`ReportReply`). |
| `GET /api/docs/comments` | `{ status, comments }` for all reports of the folder (`CommentsReply`). `status` is `ok` or `unreadable`; an unreadable file gives an empty list and the reason as `message`. |
| `POST /api/docs/comments` | Takes `{ report, quote, heading, before, after, text }` and adds a comment to a listed report. |
| `PATCH /api/docs/comments/<id>` | Takes `{ text }` or `{ status }`, where `status` is `open` or `resolved`. |
| `DELETE /api/docs/comments/<id>` | Deletes a comment. |
| `POST /api/docs/comments/<id>/replies` | Takes `{ text }` and adds a reply. |
| `PATCH /api/docs/comments/<id>/replies/<reply id>` | Takes `{ text }` and changes the user's own reply. |
| `DELETE /api/docs/comments/<id>/replies/<reply id>` | Deletes the user's own reply. |
| `POST /api/docs/comments/resolve-addressed` | Takes `{ report }` and resolves its addressed comments. |
| `POST /api/docs/open` | Opens the linked folder in the file explorer and answers `{ ok: true }`. It takes no path. |
| `GET /api/docs/programs` | `{ pandoc, libreOffice }`, each `{ found, key }` (`ProgramsReply`). `key` is the config key when its path names no program, else `null`. It searches again on each request. |
| `POST /api/docs/generate` | Takes `{ report, format }`, where `format` is `docx` or `pdf`, and answers `{ content, file }` (`GenerateReply`): the report's text that was used and the file in base64. It needs the same-origin header. |

Another method on these paths answers `405` and another path under `/api/docs` answers `404`.

`confineDocsFolder` in `viewer/backend/storage/project-folders.ts` checks a folder before it is linked. A refused folder answers `400` (`refused`) with the reason and saves nothing, so the earlier link stays. The folder rules are:

- The path is absolute, and links are followed before the other rules.
- It is not a drive root, a system folder or the home folder itself.
- It does not lie inside the viewer's repository, and `viewer/data/` is no exception.
- It exists, is a folder and can be listed.

A linked folder that later cannot be opened keeps its path, and `GET /api/docs` answers `unreadable`.

`viewer/backend/storage/report-files.ts` lists and reads the reports, and it never writes to the folder. A report is a file with the extension `.md`, in any letter case, directly in the folder, sorted by name. A file link counts only when its target lies inside the folder, so a link that leads outside is neither listed nor readable. A name with a path separator, or the name `..`, answers `400` (`invalid-name`), and a name that the list does not hold answers `404`.

### Comment routes

Every comment route except `GET /api/docs/comments`, and `POST /api/docs/open`, needs the same-origin header. `viewer/backend/storage/report-comments.ts` handles the comment requests. The rules of what may happen to a comment are in `viewer/shared/docs/comments.ts`, and the file is read and written by `viewer/shared/skill-support/comments-file.ts`, which the doc comments skill shares.

A write reads the file again, changes only the comments it is about and answers as `GET /api/docs/comments`. It also sets `gitTracked: true` when git tracks the comments file. A request that fails answers one of these:

| Status | Code | When |
| --- | --- | --- |
| `400` | `invalid-body` | The body is not a JSON object, a field is not text, a comment, reply or quote is blank, `status` is another value, or a comment `PATCH` does not hold exactly one of `text` and `status`. `before` and `after` are not refused for length but cut to 40 characters. |
| `403` | `forbidden` | The same-origin header is missing. |
| `404` | `not-found` | No folder is linked, the report of a new comment is not listed, or the comment or reply is gone. |
| `409` | `comments-unreadable` | The comments file cannot be read, is not valid or leads outside the folder. The file is left as it is. |
| `409` | `not-open` | A change to the text of a comment, or a delete, when the comment is not open. |
| `409` | `not-yours` | A change to one of Claude's replies. |
| `500` | `ignore-failed` | Git could not be told to ignore the file. The comment is not saved. |

The viewer may write two files in the linked folder, both directly in it, and only for a change to a comment:

- `.doc-comments.json` holds the comments of all reports.
- `.gitignore` gets the line `/.doc-comments.json` when the folder lies in a git repository that neither ignores nor tracks the file.

The `.gitignore` of the repository root is not changed when the linked folder lies below it, and a `.gitignore` that is a link is refused. Because git ignores the comments file, the comments are lost when the folder is deleted.

### Making a file from a report

`viewer/backend/storage/programs.ts` finds the two programs, and `viewer/backend/storage/generate-report.ts` runs them. Pandoc makes the Word file, and LibreOffice turns that file into the PDF, so both look alike. The server adds no value of a placeholder, so no request holds one.

A program is taken from its config key, `pandocPath` or `libreOfficePath`, or else from the first absolute folder of `PATH` or usual install folder that holds it. The usual folders are `Pandoc` under the user's local application data and under Program Files, `LibreOffice\program` under both Program Files folders, and `/Applications/LibreOffice.app/Contents/MacOS` on macOS. On Windows only an `.exe` counts. A config path that names no file makes the program missing without a search, so that a typing error is seen. Nothing is taken from the current folder or the linked folder.

Both keys are optional absolute paths in the viewer config, edited by hand: a request that could name a program to run would be a risk, so no route changes them. Code from before the keys existed refuses them as unknown, so going back means deleting the lines.

`POST /api/docs/generate` checks the header, then the body and the report's name (only a listed one), then that the programs are found, and only then runs. The report is read once, and that text goes to Pandoc and back to the page. A run goes like this:

- Each run has a folder of its own, made under the system's temp folder. It is removed when the run ends in any way, and removal is tried again for a short time.
- The programs are started with an argument list, no shell and no window. The report goes in through standard input, so neither its text nor its name is an argument.
- Pandoc runs with `--sandbox`, so it reads no file and calls no address that the report names, and an image becomes its description. `--data-dir` points at the run folder, so a personal `reference.docx` does not change the look. The reader options are the constant `PANDOC_READER`, with the reason for each.
- LibreOffice keeps its profile in the run folder, so an open LibreOffice window does not get in the way.
- One run at a time.
- The run is stopped after 2 minutes in total, or when the browser closes the request. The program and the processes it started are ended, with `taskkill /T /F` on Windows and through the process group elsewhere.

A refused or failed request answers one of these:

| Status | Code | When |
| --- | --- | --- |
| `400` | `invalid-body` | The body is not a JSON object, `report` is not text or `format` is not `docx` or `pdf`. |
| `400` | `invalid-name` | The report name holds a path. |
| `403` | `forbidden` | The same-origin header is missing. |
| `404` | `not-found` | No folder is linked, or the report is not listed. |
| `409` | `no-pandoc` | Pandoc is not found. |
| `409` | `no-libreoffice` | A PDF is asked for and LibreOffice is not found. |
| `409` | `busy` | Another file is being made. |
| `500` | `failed` | A program did not start, ended with another exit code than 0, or ended without its file. The reply also holds `program` (`Pandoc` or `LibreOffice`), `exitCode` (`null` when there is none) and `messages`. |
| `504` | `timeout` | The run took more than 2 minutes. |

`messages` is at most the last 4,000 characters of what the program printed, without the paths of the run folder and the temp folder.

### Settings routes

The settings routes are handled before the store lookup:

- `GET /api/project` answers the name, the served data folder, the config path, `projects` (each with an `exists` flag) and `activeProject`.
- `PUT /api/project` takes `{projectName?, dataDir?, codeBase?}` and saves the config through `saveConfig`. For a `dataDir` or `codeBase` it also switches the served folder at once. A code base is served as `<codeBase>/.plans`, confined by `confineCodeBase`, which has no `viewer/data/` exception. The route is refused with `busy` (409) while a write, create, rename, init, copy or migration is running, and with `refused` (400) when `confineDir` or `saveConfig` refuses.
- `POST /api/project/check` takes `{dir}` or `{codeBase}` and answers `refused`, `has-planner-files` (a backlog folder), `older-layout` (no backlog folder but a folder of the older layout), `empty` or `missing`.
- `POST /api/project/init` and `POST /api/project/copy` take `{dir}` or `{codeBase}`. Init of a code base creates only `.plans`, confined first. Copy goes from the served folder and never overwrites.
- `POST /api/project/add` takes `{codeBase, name?, init?}` or `{newName}`. It links a code base or creates `viewer/data/<name>`, appends the entry and switches. A project already listed is switched to, not added twice. A code base without planner files answers `needsInit` until it is called again with `init: true`.
- `POST /api/project/relocate-plan` takes `{dir}` or `{codeBase}` and is read-only. It answers `status`, `action` (`copy`, `choose` or `switch`), `needsChoice` and `exists`, the files an overwrite would replace.
- `POST /api/project/relocate-apply` takes the same target plus `choice`, one of `overwrite`, `switch` or `cancel`. It plans, copies, reads back and only then calls `replaceActive`, in that order. Any failure answers `copy-failed`, `copy-stopped`, `refused` or `choice-needed` with the config unchanged, and a target that is another saved project answers `exists`. The old folder is never touched.
- `POST /api/project/migrate` takes no body and needs the same-origin header. It runs `migrateOlderLayout` on the served folder and answers the copied and skipped lists. It never runs unasked.
- `POST /api/project/pick` takes no body. It opens the system folder dialog and answers `{dir}` or `{cancelled: true}`, or 500 `picker-unavailable` when the dialog cannot open. It saves and switches nothing, and tests replace the dialog through `setFolderDialog`.

Like every route, these answer only a loopback Host. A bad config ends the server at startup, naming the key.

## The web app

The web app is one page. `viewer/frontend/index.html` is the only HTML entry of the Vite build, and `viewer/frontend/src/main.tsx` mounts React Router 7 there in declarative mode (a `BrowserRouter` around the route list in `viewer/frontend/src/app/routes.tsx`). The app imports logic from `viewer/shared/` by relative path.

### Addresses

Each tool and each tab has its own address, so a bookmark, a reload and the browser's Back and Forward buttons all work. The routes are:

- `/` is the home page (`viewer/frontend/src/app/HomePage.tsx`), which links to each tool.
- `/backlog` redirects to `/backlog/editor`.
- `/backlog/:tab` is the backlog tool (`viewer/frontend/src/tools/backlog/BacklogTool.tsx`). The tabs are `editor`, `stories`, `graph`, `proposed`, `lexicon`, `review` and `settings`, listed in `viewer/frontend/src/tools/backlog/tabs.ts`.
- `/backlog-portal/*` redirects to `/backlog`, so an old bookmark still works.
- `/docs-editor` is the Document editor (`viewer/frontend/src/tools/docs-editor/DocsEditorTool.tsx`). Its Documents and Settings tabs share the address, `?report=` names the open report, and a deeper path is Not Found.
- Any other address shows the Not Found page (`viewer/frontend/src/app/NotFoundPage.tsx`).

The open tab comes only from the address. `resolveTab` in `viewer/frontend/src/tools/backlog/tabs.ts` turns the address's tab into the tab to show: it gives `settings` when no backlog is open, `editor` in place of `review` when there is no review file, and nothing (the Not Found page) for a name that is not a tab. `useTab` in `viewer/frontend/src/tools/backlog/shell/useTab.ts` waits until the backlog and the review file have been read, so a reload on `/backlog/review` does not fall back before the review file is known. When the resolved tab differs from the address, it replaces the address without adding a history entry, so Back does not return to an address that cannot be shown. Choosing a tab adds a history entry.

### Folder layout

`viewer/frontend/src/` is grouped by tool and by feature:

- `app/` holds the route list, the home page and the Not Found page.
- `shared/` holds what every tool may use: `ui/` (components), `hooks/`, `lib/` (pure logic), `api/` (the API clients) and `style.css`.
- `viewer/frontend/src/tools/backlog/` holds the backlog tool: `BacklogTool.tsx` (the top component), `tabs.ts`, `backlog.css`, `shell/` (header, file bar, tab state, backlog and project state, shortcuts), `shared/` (code several backlog features use, such as `StoryList.tsx` and `story-form/`) and `features/<feature>/` (one folder per tab: `editor`, `stories`, `graph`, `proposed`, `lexicon`, `review`, `settings`).
- `viewer/frontend/src/tools/docs-editor/` holds the Document editor in one folder, with its styles in `docs-editor.module.css`.

The linter (`npm run lint`, rules in `viewer/eslint.config.mjs`) enforces three import rules inside the frontend:

- Code in `viewer/frontend/src/shared/` imports nothing under `tools/` or `app/`.
- A tool imports no other tool.
- A feature imports no other feature.

Code that two backlog features need goes in `viewer/frontend/src/tools/backlog/shared/`, so a tab can be moved or removed alone. `app/` may import tools, because the routes there mount them.

On `localhost` (see [One address for pages](#one-address-for-pages)) the server sends `viewer/frontend/dist/index.html` for any path that is not under `/api/` and whose last segment has no file extension, so a reload or a bookmark on `/backlog/graph` loads the app and the router takes over. A path with an extension that has no file in `dist/` answers `404`, so a missing script or style file is not hidden behind the page. `staticTarget` in `viewer/backend/server.ts` makes this choice. The `VIEWER_DIST_DIR` environment variable points the server at another dist folder, which the static-file test uses.

`viewer/frontend/src/shared/api/files.ts` is the API client. `createFileStore(kind)` gives `list`, `read`, `create`, `write`, `rename` and `openFolder`, with the backlog named without `.csv`. `viewer/frontend/src/shared/api/docs.ts` holds the Document editor's calls for the folder, the reports and the comments, and reuses the request and error handling of `files.ts`. `viewer/frontend/src/shared/style.css` holds the common styles.

### Design scales

`viewer/frontend/src/shared/style.css` defines the design scales as CSS variables in `:root`, so the home page and both tools share them. `viewer/frontend/src/tools/backlog/backlog.css` and `viewer/frontend/src/tools/docs-editor/docs-editor.module.css` use the names and hold no one-off font size.

- Type: `--text-xs` 12px, `--text-sm` 14px, `--text-md` 16px, `--text-lg` 20px, `--text-xl` 24px. Sizes are in `px`, never `em`, and no text is below 12px or lighter than weight 400.
- Spacing: `--space-1` to `--space-6`, which are 4, 8, 12, 16, 24 and 32px.
- Radius: `--radius-sm`, `--radius-md` and `--radius-full`. The older `--radius` is the medium one.
- Shadow: `--shadow-1` to `--shadow-4`.
- Colour: a grey ramp `--grey-50` to `--grey-900` and an accent ramp `--accent-100` to `--accent-900` (five shades). The named colours (`--bg`, `--surface`, `--text`, `--muted`, `--border`, `--accent` and the warning and error ones) keep their names and pick from the ramps; the dark theme overrides them in a `prefers-color-scheme` block.
- Placeholder: `--ph-bg`, `--ph-text` and `--ph-border` mark an unfilled placeholder in a report, with dark text on yellow in both themes.
- States: `--accent-tint` is the selected-row background, `--hover-bg` the hover fill, `--disabled-bg`, `--disabled-text` and `--disabled-border` the disabled look (flat grey, no opacity, no hover change), and `--focus-ring` the one focus ring every control uses.
- Layout: `--page-max` (1600px) is the widest the content grows; above it the page is centred.

Text, muted, placeholder and disabled colours keep at least 4.5:1 contrast with their fill in both themes. The Graph tab fits the graph to its canvas on first show and on every canvas resize, never below the zoom that keeps node text at 11px and never above 100%, and a graph too large for that is panned.

### The backlog portal

`viewer/frontend/src/tools/backlog/` holds the backlog portal. These parts are worth knowing:

- `viewer/frontend/src/tools/backlog/features/graph/graph.ts` lays out the dependency graph for the Graph tab. `groupStories` folds the stories into features or epics for the Features and Epics levels, which are read-only and reuse `layoutGraph`.
- `viewer/frontend/src/tools/backlog/shell/useBacklog.ts` holds the reducer state, and `viewer/frontend/src/shared/hooks/useAutosave.ts` saves after a delay and retries on failure, for example when the file is locked in Excel. For the backlog it also keeps the stories on disk as a baseline, and after each write it queues a `POST /api/relink` job with the save's ID changes (`viewer/frontend/src/shared/lib/relink-queue.ts` runs the jobs in order and retries only the backlogs that failed), so the status stays saving or failed until the other backlogs are updated.
- `viewer/frontend/src/tools/backlog/features/<feature>/` holds each tab, for example `viewer/frontend/src/tools/backlog/features/editor/EditorTab.tsx`.

### Component layout

The large tabs are split into parts, so no file mixes several jobs. Each parent keeps the state and passes props down. Every path below is under `viewer/frontend/src/tools/backlog/` unless it says otherwise.

- `viewer/frontend/src/tools/backlog/features/graph/GraphTab.tsx` composes `GraphToolbar.tsx`, `GraphCanvas.tsx` (with `graphGeometry.ts`), `GraphDetail.tsx` and `GraphUnlinked.tsx` in the same folder.
- `viewer/frontend/src/tools/backlog/shared/story-form/StoryForm.tsx` composes `StoryHeader.tsx` (its No design needed checkbox shows only when the Editor tab passes `onNoDesign`, which is separate from the Proposed tab's `onBench`) and the sections `StoryFitSections.tsx`, `EstimateSection.tsx`, `DependenciesSection.tsx`, `CriteriaSection.tsx` and `ClarificationsSection.tsx`, and `storyFormNav.ts` holds the arrow-key navigation between fields. The shared field parts are in `viewer/frontend/src/shared/ui/FormParts.tsx`.
- `viewer/frontend/src/tools/backlog/features/stories/StoriesTab.tsx` composes `StoriesBulkBar.tsx`, `StoriesFilters.tsx` and `StoriesTable.tsx`, with the column list in `storiesColumns.ts`. `story-status.ts` works out each story's status (`storyStatuses`: Built, Planned, No design needed, Design in progress, Design complete or Not started, the first that applies), its tooltip content and its sort rank, and `StatusWord.tsx` draws the icon and word. `StatusFilter.tsx` is the Status filter, a button that opens a list of tick boxes, and `story-table.ts` leaves out the ticks of the three statuses that only the design index decides while it cannot be read. `useDesignIndex.ts` reads the open backlog's `design-index` file and `useBuiltStories.ts` asks the [built stories route](#built-stories-route) which stories the finished slices list. Both return `loaded`, so the Status cells stay blank until both have answered for the open backlog. `BacklogTool.tsx` calls both hooks, adds their `reload` to `refreshAll` (the tab-focus refresh and Reload) and passes their answers to `StoriesTab`, which computes the statuses from the live stories. The design index is read through the existing file API (`createFileStore`, where a missing file reads as empty text) and parsed with `parseDesignIndexCsv`. The design state of each story comes from `designStates` in `viewer/shared/skill-support/design-index.ts` (no design needed, no rows, changed, gaps or complete), which joins the design skill's own checks (`compareIndex` and `checkCoverage`), so the viewer and the skills agree on what a changed story and a gap are, and the tab writes neither file. A Planned entry stays unchanged (`changed: false`) but holds the gaps of its story's rows, changed or not, and `hasGapWarning` tells `StoriesTable.tsx` to draw the warning. It holds none for a Built story, a marked story, a story with no rows or an unreadable design index. The Migrate dialog and its flow (`viewer/frontend/src/tools/backlog/shared/MigrateDialog.tsx`, `viewer/frontend/src/tools/backlog/shared/useMigrateFlow.ts`) sit in the tool's `shared/` folder, because the Review tab opens them too, for a move suggestion, with the target already chosen. The pure decisions of the review Apply paths are in `viewer/frontend/src/tools/backlog/shared/review-paths.ts`.
- `viewer/frontend/src/shared/ui/Layout.tsx` has the `Stack`, `Row` and `Grid` helpers. Each takes the spacing token (`--space-1` to `--space-6`) as a prop, so a gap is named by the scale and not written as a number.

### Backlog tool hooks and shortcuts

`BacklogTool.tsx` wires the tabs together and leaves the review, proposed and shortcut logic to three hooks:

- `viewer/frontend/src/tools/backlog/features/review/useReviewFlow.ts` wraps `useReview` and adds the suggestion counts, Apply, Dismiss and Accept all. It no longer steps out of the Review tab when the review file goes away: the address fallback in `useTab` does that.
- `viewer/frontend/src/tools/backlog/features/proposed/useProposedFlow.ts` wraps `useProposals` and adds accepting proposed stories and moving a story from the Editor to Proposed. It takes the `useReview` result, because a moved story's open suggestions are dismissed.
- `viewer/frontend/src/tools/backlog/shell/useShortcuts.ts` holds the shortcut table, which drives both the key handler and the Shortcuts popover, and returns the popover rows.

The key handler skips a key when `ignoresKey` in `viewer/frontend/src/tools/backlog/shell/shortcuts.ts` says so. That function is pure, so a Node test covers it (`viewer/test/frontend/shortcuts.test.ts`). It ignores only a plain key (no Ctrl, Alt or Meta) typed in an input, textarea, select or contenteditable element, so typing is never read as a shortcut. Every shortcut uses Ctrl or Alt, so each still works while a field has focus, as the Keyboard shortcuts requirement asks.

### Cues besides colour

`viewer/frontend/src/shared/ui/StateMark.tsx` prints the word and icon ("Incomplete", "Warning") beside every red or yellow row: the Editor list, the Stories table, the story form header, the Graph node and the unlinked list. A required story field that is empty shows "Required" beside its label and carries `aria-invalid`, an empty optional one shows "Not set", a selected Graph node says "Selected", and a failed save shows "Save failed" with a cross. Acceptance criteria have Move up and Move down buttons, and each Editor row has them too, within its feature, as the keyboard alternative to dragging.

### Confirmation dialog

`viewer/frontend/src/shared/ui/ConfirmDialog.tsx` is the one in-page dialog for every delete, clear and discard, built on the native `dialog` element, and `viewer/frontend/src/shared/hooks/useConfirm.ts` opens it and returns the answer as a promise. No code calls the browser's `confirm()`. The dialog names what will go and how many, focuses Cancel first, closes on Escape and returns focus to the button that opened it. A request marked `danger` gets the bold red final button, and the button that opened the dialog stays a plain button. Proposed's Delete selected, Review's Clear all, Lexicon's Delete term, the Stories delete and bulk delete, and the discard of unsaved changes all go through it.

### Tab header, empty state and primary buttons

Every backlog tab starts with `viewer/frontend/src/shared/ui/TabHeader.tsx`: the title on the left and the tab's actions on the right. A tab with nothing to show renders `viewer/frontend/src/shared/ui/EmptyState.tsx` once, with a title, one line of help and, where it applies, one action (Add story on an empty Proposed tab, Clear filters on an empty Stories search). The Document editor uses it too, and passes a form or more buttons as its children. The toolbar that needs rows, such as accept and delete on the Proposed tab, is hidden while the state shows.

Each view has at most one primary-styled button. Per-item buttons repeated down a list, the Apply on a review suggestion and on a lexicon suggestion, are plain buttons.

### Stories bulk bar

The Stories table's bulk bar is quiet until a row is ticked: it has no accent border and no enabled action, then shows the count of ticked rows. It does not repeat the table's filters. A bulk action applies only to the ticked rows that match the current search and filters, chosen by `visibleChecked` in `viewer/frontend/src/tools/backlog/features/stories/story-table.ts`, and when ticked rows are hidden the bar and the confirmation name both the visible and the hidden count.

### Panel sizes

`viewer/frontend/src/shared/hooks/usePanelSizes.ts` keeps the widths of the draggable list divider on the Editor, Proposed and Lexicon tabs (through `viewer/frontend/src/shared/hooks/useListWidth.ts`) and of the Stories table's Epic, Feature and Title columns (the ID, Points, Depends On and Status columns have a fixed width, and Title takes the spare width). They are kept in `localStorage` under `planner.listWidth.<tab>` and `planner.colWidth.<column>`. `viewer/frontend/src/shared/ui/ResizeHandle.tsx` is the drag handle, and a double-click resets it. The limits are in `viewer/frontend/src/shared/lib/panel-size.ts`.

### Folded epics and features

`viewer/frontend/src/shared/hooks/useCollapsed.ts` keeps the Editor's folded epics and features. Closed keys are named by epic or feature name, kept in `localStorage` under `planner.collapsed.<backlog>`, and pruned once the backlog is loaded. The rules are in `viewer/frontend/src/shared/lib/collapse.ts`.

`BacklogTool` holds this hook, calls `reveal` when a story is added, accepted or given another Epic or Feature, and passes it to `StoryList` as the opt-in `collapse` prop. That prop also shows the Collapse and Expand buttons. The Proposed tab's list keeps its own folds, which are not stored.

### Locking a group

With the opt-in `onLockGroup` prop, each Epic and Feature head also has a lock button. It locks or unlocks the stories of that group through `lockGroup` in `useBacklog`, and `groupLockState` in `viewer/shared/backlog/ids.ts` gives the head's mark. Nothing about the group is stored, so a story added later is unlocked. The Proposed tab's list has no lock button.

### Settings tab

`viewer/frontend/src/tools/backlog/features/settings/SettingsTab.tsx` works with `viewer/frontend/src/tools/backlog/features/settings/useSettings.ts` and handles the code base and the data folder (the project name is not edited here: the Project dropdown in the header names the project). Its fields sit under two headings: Project (code base) and Storage (data folder and config file). Each path is a read-only box that stays selectable, so it can be copied, and carries the whole path as its tooltip when the box cuts it short. The explanation of a risky action is a tooltip of its button, shown on hover and on keyboard focus, and Overwrite, the step that replaces files, is the bold red button of the folder offer.

- The data folder box is read-only. Change folder opens the system folder dialog through `POST /api/project/pick`, which the server opens because a browser cannot return a full path.
- The chosen folder relocates the current project through `relocate-plan` and `relocate-apply`. An empty or missing target is copied to without a prompt. A target with backlog folders shows the files an overwrite would replace and asks Overwrite, Just switch or Cancel. The new path is saved only after the read-back, so a failed copy shows its reason and changes nothing.
- Change code base is the same flow on `<code base>/.plans`, and Move data into a code base is the same button for a `dataDir` setup.
- Run init remains, and a Migrate action shows when the folder holds the older layout.

### Project dropdown

`viewer/frontend/src/tools/backlog/shell/FileBar.tsx` has a Project dropdown left of the Backlog dropdown, with `viewer/frontend/src/tools/backlog/shell/useProjects.ts` and `viewer/frontend/src/tools/backlog/shell/AddProjectDialog.tsx`. Add Project comes first and the saved projects follow, with a missing folder disabled. Choosing one settles pending saves and reuses the live switch, and no file is touched. The dialog links a code base or creates a project from a name, through `POST /api/project/add`.

Skill sessions use the new folder once they are restarted. The FileBar shows a notice when the data folder holds the older layout.

### Lexicon tab

`viewer/frontend/src/tools/backlog/features/lexicon/LexiconTab.tsx` works with `viewer/frontend/src/tools/backlog/features/lexicon/useLexicon.ts`, which reuses `useAutosave` through its `serialize` option. An existing term saves when a field is left, and a refused change stays on screen with the reason. `useLexicon` and `useLexiconSuggestions` read the data folder's shared files, so every backlog shows the same terms. While the merge waits, `useLexiconMerge.ts` holds the plan and `LexiconMergePanel.tsx` replaces the term list and form; the pure check that every conflict has a choice is `merge-choices.ts`.

## The Document editor

`DocsEditorTool.tsx` chooses the screen: no folder linked, a folder that cannot be opened, a change of folder, or the Documents and Settings tabs. It also moves the keyboard focus when a screen change removes the focused control. Every path in this section is under `viewer/frontend/src/tools/docs-editor/` unless it says otherwise.

### Folder and report hooks

`useDocsFolder.ts` reads the linked folder and its list of reports on load, on Refresh and when the page becomes visible again. It numbers its requests and drops an older answer, so a slow read cannot undo a newer link.

`useReport.ts` reads the open report, then reads it again 3 seconds after each answer while the page is visible, so two reads never overlap. Each read also gets the comments. A comments answer is dropped when a write was under way, started or ended since the read was sent, so an older answer cannot undo a saved change. An answer for a report that is no longer open is ignored. The server is polled because `fs.watch` is unreliable for editors that replace a file. What to show after a read is decided by the pure function `afterRead` in `report-reload.ts`: a failed read keeps the last text of the same report with the reason, and an unchanged answer returns the same object, so the page is not rendered again and does not scroll. `viewer/test/frontend/report-reload.test.ts` covers it.

### The open report

`DocumentsTab.tsx` takes the open report from `?report=`. With none, the first report of the list opens and is written into the address without a history entry, while choosing a report adds one. A name that the list does not hold shows a message and is not requested. Another report starts at its top, and a report chosen in the list is brought into view once it has answered, because the columns stack on a narrow screen.

### Rendering a report

`report-markdown.ts` turns the text into React elements and the outline, as [Logic Layer](Logic-Layer.md) describes. For the page it also does the following:

- Only `http:`, `https:`, `mailto:` and `#` links are active, because a relative address would open the Not Found page.
- Report headings render one level down, because the page has its own level 1 heading.
- Each table and code block can be focused, so the keyboard can scroll one that is too wide.

### Commenting on a report

[Logic Layer](Logic-Layer.md#comments-on-a-report) describes the comments file and how commented text is found again. This section covers only the page.

`report-text.ts` turns a report into one string of text. The same walk reads the rendered syntax tree and the page's elements, so an offset means the same place in both. `rehype-marks.ts` uses it to wrap commented text in `<mark>` while the report renders, so React stays in charge of the page.

`useSelectionWatch.ts` waits until a selection in the report stops changing. `SelectionButton.tsx` then shows a Comment button beside it, and Enter does the same. It keeps its own state, so selecting never renders the report again.

The comment box is rendered into one element that `use-slot-host.ts` keeps. The report puts that element below the commented block, or above the report when the text is gone. Because the element stays the same when it moves, the box keeps its state and focus.

The side panel is `SidePanel.tsx`, with a Comments and a Placeholders tab built from `TabList.tsx`. Both tab panels stay, so typed text survives a change of tab. Choosing a highlight in the report opens the Comments tab.

`ReportArea.tsx` holds the typed comment, replies and edits above the report and the cards, so a new read does not clear them. It has the report's name as its key, so another report starts with nothing typed. The user is asked before typed text is lost. `useOpenReport.ts` asks before another report opens, and `DocsEditorTool.tsx` asks before the folder changes. A reload or close gets the browser's own warning.

### Placeholders and values

[Logic Layer](Logic-Layer.md) describes a stored entry and how a value finds its place. This section covers only the page. No value goes into a request, the address, the title or a log.

| Module | What it does |
| --- | --- |
| `values-store.ts` | Reads and writes one `localStorage` entry per report, on a storage that is passed in. It keeps a refused write in memory, and never overwrites an unreadable entry |
| `useValuesStore.ts` | The page's store. It computes again after a change here or a `storage` event from another tab |
| `usePlaceholders.ts` | The open report's fields, unplaced values, shown values and actions. It holds the choice of the switch until the page is loaded again |
| `placeholder-fields.ts` | The fields, the start of the switch and the texts of the counts. Pure |
| `PlaceholderPanel.tsx`, `PlaceholderField.tsx`, `UnplacedValues.tsx`, `ViewSwitch.tsx` | The tab's content and the switch |
| `unfilled-counts.ts`, `useUnfilledCounts.ts` | The unfilled counts of the listed reports |
| `private-guard.ts`, `RefusalMessage.tsx` | The check of a typed text against the values, the four requests that send one, and the message of a refusal |

`private-guard.ts` is the only module of the tool that imports the requests which add or change a comment or reply, and a test fails when another one does. It reads the values from the store at each check. A box also asks it before it sends, so a refused text starts no save and the header shows no save state. A box that was refused once is checked on each render until it closes.

The stored places are brought up to date only when a new text of the report has been read, not when the entry changes. Otherwise two browser tabs that hold different texts would write the entry in turns.

For the counts, a report is read when the list gives it a new `stamp`, at most four at a time, and only its places are kept. The open report counts from its polled text, and is read once more after another one opens. A failed read shows no count and is not repeated for the same stamp.

## Adding a tool

The steps to add a new tool are in [Workflow](../../Workflow.md).
