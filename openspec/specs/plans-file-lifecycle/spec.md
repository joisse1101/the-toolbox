# plans-file-lifecycle Specification

## Purpose

Says, in one place, which files the story skills and the `jois-code` commands write under the planner's data folder, who writes each one, how long it lives and whether it belongs in git, so a user can set up `.gitignore` before any skill runs.

## Requirements

### Requirement: One table lists every file under the data folder
The toolkit SHALL keep one table of the files written under the data folder: those directly inside the data folder (written `<data folder>/<file>`) and those under `<data folder>/<backlog>/`. Each row SHALL give the path pattern, the skill, command or portal that writes it, and one lifecycle: `committed`, `local`, `user decides`, or `removed by archive`. `removed by archive` SHALL mean deleted when archive runs, after a local backup. No skill or command SHALL hold its own copy of the table. The `.gitignore` block printed from the table SHALL re-include the committed files of both levels.

#### Scenario: Rows of the table
- **WHEN** the table is read
- **THEN** it lists `<data folder>/lexicon.csv`, `user-stories.csv`, `backlog.json`, `context-map.json`, `context-map.md`, `slices/<slice>/ARCHIVED.md` and `slices/<slice>/source.json` as `committed`
- **AND** `<data folder>/lexicon-suggestions.csv`, `user-stories/proposals.csv`, `user-stories/review.csv` and `user-stories/review.csv.decided` as `local`
- **AND** `slices/<slice>/UC-<slice>.md` and `slices/<slice>/tasks.md` as `user decides` and `removed by archive`
- **AND** `slices/<slice>/review.md`, `validation.md`, `validation.partial.md`, `decisions.md` and `review-comments.md` as `local` and `removed by archive`

#### Scenario: Triage row
- **WHEN** the row of `slices/<slice>/review-comments.md` is read
- **THEN** it names `/jois-code:triage` as the writer, and `/jois-code:apply` (fix mode marks entries fixed) beside it

#### Scenario: A writer adds a file
- **WHEN** a skill or command starts writing a file under the data folder that the table does not list
- **THEN** the toolkit tests fail until the table lists it

#### Scenario: Working files outlive the archive
- **WHEN** the table is read for a file marked `removed by archive`
- **THEN** it says the archive run deletes the file, and a local backup outlives it

#### Scenario: Gitignore block
- **WHEN** the printed `.gitignore` block is built from the table
- **THEN** `review-comments.md` is not re-included, so git keeps ignoring it

#### Scenario: Shared lexicon committed
- **WHEN** the printed `.gitignore` block is built for a data folder `.plans`
- **THEN** it re-includes `.plans/lexicon.csv` and does not re-include `.plans/lexicon-suggestions.csv`

### Requirement: Each skill and command links to the table
The `SKILL.md` of `jois-story-explore`, `jois-story-propose`, `jois-story-review`, `jois-story-plan` and `jois-story-verify`, and the command files of `jois-code:apply`, `jois-code:review`, `jois-code:validate`, `jois-code:archive`, `jois-code:run` and `jois-code:triage`, SHALL each name the files it writes and link to the table for their lifecycle. A skill that writes no file SHALL say so.

#### Scenario: Skill that writes nothing
- **WHEN** a reader opens `jois-story-explore`'s `SKILL.md`
- **THEN** it says the skill writes no file and links to the table

#### Scenario: Command that writes a working file
- **WHEN** a reader opens the `jois-code:validate` command file
- **THEN** it names `validation.md` and `validation.partial.md`, says archive removes them, and links to the table

#### Scenario: Run command names its log
- **WHEN** a reader opens the `jois-code:run` command file
- **THEN** it names `decisions.md`, says archive removes it, and links to the table

#### Scenario: Triage command names its file
- **WHEN** a reader opens the `jois-code:triage` command file
- **THEN** it names `review-comments.md`, says archive removes it, and links to the table

### Requirement: A gitignore block is printed from the table
The plan skill SHALL include a script that prints a `.gitignore` block built from the table. The block SHALL ignore the contents of each folder rather than the folder, and SHALL re-include each `committed` file. It SHALL ignore each `local` file and SHALL re-include each `user decides` file, so it stays untracked until the user commits it. The script SHALL print only and SHALL NOT write any file.

#### Scenario: Block keeps folders re-includable
- **WHEN** the script prints the block
- **THEN** it uses patterns such as `.plans/*/slices/*/*` with `!.plans/*/slices/*/ARCHIVED.md`, and never a bare `.plans/` that would stop a file inside from being re-included

#### Scenario: Status matches the table
- **WHEN** a mock `.plans/` tree holds one file of every row, the printed block is the repo's `.gitignore`, and `git status --porcelain --untracked-files=all` runs
- **THEN** it lists every `committed` and every `user decides` file and no `local` file

#### Scenario: Offered when the data folder is created
- **WHEN** any story skill creates the `.plans` folder with `init-plans.mjs` after the user said yes
- **THEN** the script prints the block after its "Created" line, and the skill tells the user to review it and add it to `.gitignore` themselves

### Requirement: The design links stay local and the story index is committed
The table SHALL list `designs.json` as `local` and `design-index.csv` as `committed`, both written by `jois-story-design`. The printed `.gitignore` block SHALL ignore `designs.json` and re-include `design-index.csv`. Archive SHALL NOT delete or edit either file.

#### Scenario: Rows of the table
- **WHEN** the table is read
- **THEN** it lists `designs.json` as `local` and `design-index.csv` as `committed`, both written by `jois-story-design`

#### Scenario: Archive keeps the index
- **WHEN** a slice is archived and its working files are deleted
- **THEN** `design-index.csv` and `designs.json` are unchanged

#### Scenario: Status matches the table
- **WHEN** a mock `.plans/` tree holds a `design-index.csv` and a `designs.json`, and the printed block is the repo's `.gitignore`
- **THEN** `git status --porcelain --untracked-files=all` lists `design-index.csv` as untracked and not ignored, and does not list `designs.json`

### Requirement: The table lists the archived folder
The table SHALL list `slices/archived/<slice>/ARCHIVED.md` and `slices/archived/<slice>/source.json`, written by `/jois-code:archive`, as `committed`. The printed `.gitignore` block SHALL re-include both and ignore every other file of an archived slice's folder.

#### Scenario: Rows of the archived folder
- **WHEN** the table is read
- **THEN** it lists both paths as `committed` with `/jois-code:archive` as the writer

#### Scenario: Status of an archived slice
- **WHEN** a mock `.plans/` tree holds `ARCHIVED.md`, `source.json` and `notes.md` in `slices/archived/streaks/`, the printed block is the repo's `.gitignore`, and `git status --porcelain --untracked-files=all` runs
- **THEN** it lists `ARCHIVED.md` and `source.json` and not `notes.md`

#### Scenario: Open slices are unaffected
- **WHEN** the same tree holds an open slice with one file of every row
- **THEN** git shows and ignores the same files of that slice as with the earlier block

### Requirement: The block lets the packed design copies into git
The table SHALL list `slices/<slice>/designs/`, written by `jois-story-plan`, as `committed` and `removed by archive`. The printed `.gitignore` block SHALL re-include the folder with everything in it, the `.dc.html` files and the folders below it included. The export script keeps private links out of the folder, so the block does not have to.

#### Scenario: Row of the design folder
- **WHEN** the table is read
- **THEN** it lists `slices/<slice>/designs/` with `jois-story-plan` as the writer, `committed`, and `removed by archive`

#### Scenario: Packed copies are not ignored
- **WHEN** a mock `.plans/` tree holds a slice with `designs/mock-pages/a.dc.html`, `designs/mock-pages/_runtime/support.js` and `designs/mock-pages/pack.json`, the printed block is the repo's `.gitignore`, and `git status --porcelain --untracked-files=all` runs
- **THEN** it lists all three files as untracked and not ignored

#### Scenario: Older block
- **WHEN** the repo's `.gitignore` is the printed block followed by the older line `.plans/*/slices/*/designs/*.dc.html`
- **THEN** git lists `designs/mock-pages/a.dc.html` as untracked, and still ignores a raw `designs/a.dc.html`

#### Scenario: Archived slice
- **WHEN** an archived slice's folder holds a `designs/` folder
- **THEN** git ignores it, as it ignores every other file of an archived slice
