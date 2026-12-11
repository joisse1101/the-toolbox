# backlog-folder-layout Specification

## Purpose

Defines how a backlog is stored as one self-contained folder, how a backlog is named and found, and how data in the older layout (one folder per kind of file) is copied into it. A backlog can then be copied, shared, moved or deleted as a unit.

## Requirements

### Requirement: A backlog is one folder
Each backlog SHALL be one folder directly inside the data directory, named by the backlog's name. A subfolder SHALL count as a backlog if and only if it holds `user-stories.csv`.

#### Scenario: Backlog found by its file
- **WHEN** the data directory holds `iam/user-stories.csv`, `payments/user-stories.csv` and a folder `logs/`
- **THEN** the backlogs are `iam` and `payments`, and `logs` is not one

### Requirement: What a backlog folder holds
A backlog folder SHALL hold, under fixed names, `user-stories.csv`, `user-stories/review.csv` and `user-stories/proposals.csv`, which are the starting files and always exist in a backlog the system creates. It SHALL also hold `backlog.json`, which holds the backlog's initials (see `backlog-initials`) and always exists in a backlog the system creates. It SHALL also hold, when they exist: the `user-stories/review.csv.decided` sidecar; `repo.json`; `context-map.json` and `context-map.md`; `designs.json` and `design-index.csv`, which `jois-story-design` writes; and the folder `slices/` (one folder per slice). A backlog folder SHALL NOT hold a lexicon or a suggestions file of its own; a `lexicon.csv` or `lexicon/lexicon-suggestions.csv` left there from earlier versions is read only by the merge of `lexicon-merge`. A reader SHALL still treat a missing starting file as an empty one, so a folder that holds only `user-stories.csv` keeps working, and a folder without `backlog.json` SHALL work with the default initials until they are saved. A reader SHALL treat a missing `design-index.csv` as a file with no rows.

#### Scenario: Starting files present
- **WHEN** the system creates a backlog
- **THEN** its folder holds the three starting files and `backlog.json`, and none of the other files or folders

#### Scenario: Optional files missing
- **WHEN** a backlog folder holds only `user-stories.csv`
- **THEN** it works with no review, proposals, `backlog.json` or design files, and each file is created when first needed

#### Scenario: Design index missing
- **WHEN** a backlog folder has no `design-index.csv`
- **THEN** a reader sees a story index with no rows and no error

### Requirement: A backlog is named by its folder name
Everywhere a backlog is named (the portal, the file API and the story skills' scripts) it SHALL be named by its folder name, without `.csv`. A name given with a trailing `.csv` SHALL be read as the name without it. A name SHALL follow the same rules as a folder name valid on Windows and SHALL NOT contain a path separator.

#### Scenario: Name with and without extension
- **WHEN** a skill script is given `iam.csv` or `iam`
- **THEN** both mean the backlog `iam`

#### Scenario: Unsafe name
- **WHEN** a request names a backlog such as `../x` or `a/b`
- **THEN** it is rejected and nothing is read or written

### Requirement: Files are addressed by backlog and kind
The file API SHALL address a backlog's CSV files by the backlog name and the kind of file (`backlog`, `review`, `proposals`, `design-index`), and SHALL map each kind to its fixed file name in the backlog folder. It SHALL reach only those files. It SHALL NOT reach `designs.json`, `slices/`, `logs/` or any other file or folder. The data folder's lexicon and suggestions files SHALL be reached only through their own routes, which name no backlog.

#### Scenario: Read a lexicon
- **WHEN** a client reads the lexicon while backlog `iam` is open
- **THEN** the system returns `<data folder>/lexicon.csv` through the lexicon route, which names no backlog

#### Scenario: Read a design index
- **WHEN** a client reads the `design-index` of backlog `iam`
- **THEN** the system returns `iam/design-index.csv`, or an empty file when the backlog has none

#### Scenario: Lexicon is not a kind
- **WHEN** a client asks for the kind `lexicon` or `lexicon-suggestions` of backlog `iam`
- **THEN** the system answers that the kind is unknown, and `iam/lexicon.csv` is not read

#### Scenario: Other files unreachable
- **WHEN** a client asks for the kind `slices`, or for any name outside the four kinds
- **THEN** the system answers that the kind is unknown

### Requirement: Create a backlog
The system SHALL create a backlog on request by creating its folder holding the three starting files, each with only its columns and no rows, and `backlog.json` holding the backlog's default initials, the lowest `B<n>` that no sibling backlog uses (see `backlog-initials`). The backlog SHALL be built from nothing: no story, proposal, review row or slice SHALL be taken from another backlog, the initials SHALL be fresh and not copied from another backlog, and no request SHALL ask the system to copy one. Creating a backlog SHALL NOT create or change the data folder's lexicon or suggestions file. The set of starting files SHALL be defined once and used by every way the system creates a backlog. It SHALL NOT overwrite an existing folder. When the name is taken, it SHALL use the next free numbered name (`name-2`, `name-3`, ...) and return the name used. If any file cannot be written, the system SHALL remove the folder it just made and report the failure, so no partial backlog is left.

#### Scenario: Name is free
- **WHEN** a client creates `sprint-12` and no such folder exists
- **THEN** `sprint-12` holds `user-stories.csv`, `user-stories/review.csv` and `user-stories/proposals.csv`, each with its header row only, and `backlog.json` with the default initials, and `sprint-12` is returned

#### Scenario: Name is taken
- **WHEN** a client creates `sprint-12` and the folder exists
- **THEN** `sprint-12-2` is created, the original is untouched and `sprint-12-2` is returned

#### Scenario: Another backlog exists
- **WHEN** a client creates a backlog while `iam` holds stories, proposals and slices
- **THEN** the new backlog holds none of them, its initials differ from those of `iam`, and `iam` is unchanged

#### Scenario: Shared lexicon untouched
- **WHEN** a client creates a backlog and `<data folder>/lexicon.csv` holds terms
- **THEN** the lexicon file is byte-for-byte unchanged and the new backlog's Lexicon tab shows those terms

#### Scenario: A file cannot be written
- **WHEN** writing one of the starting files, or `backlog.json`, fails
- **THEN** the new folder is removed, no backlog with that name is listed and the failure is reported

### Requirement: Rename a backlog
The system SHALL rename a backlog by renaming its folder, so every file and slice moves with it, `backlog.json` included. The new name MUST be valid, MUST NOT already exist and MUST NOT be a reserved name (`logs`). A rename SHALL NOT change the backlog's initials, and no story ID SHALL change because of it.

#### Scenario: Successful rename
- **WHEN** a client renames `iam` to `identity`
- **THEN** the folder becomes `identity` with all its files, and `identity` is returned

#### Scenario: Initials kept
- **WHEN** a client renames `iam`, whose initials are `B1`, to `identity`
- **THEN** `identity` holds `backlog.json` with `B1` and no story ID changed

#### Scenario: Target exists
- **WHEN** the new name is already a folder in the data directory
- **THEN** the system returns a conflict error and nothing changes

#### Scenario: A file is locked
- **WHEN** the rename fails because another program holds a file in the folder open
- **THEN** the system returns a locked error and the folder keeps its old name

### Requirement: Migrate the older layout by copy
The system SHALL, only on the user's request from the Settings tab, copy data in the older layout (folders `backlogs/`, `reviews/`, `proposals/`, `lexicons/`, `lexicon-suggestions/`, and `diagrams/`) into the new layout in the current data directory, one folder per `backlogs/<name>.csv`. It SHALL reply with what was copied and what was skipped.

#### Scenario: Older layout present
- **WHEN** the data directory holds `backlogs/iam.csv`, `reviews/iam.csv` and `diagrams/iam/UC-login/`, and the user asks to migrate
- **THEN** `iam/user-stories.csv`, `iam/user-stories/review.csv` and `iam/slices/UC-login/` exist with the same contents and the older files are unchanged

#### Scenario: A file in the older layout has no backlog
- **WHEN** `reviews/ghost.csv` exists with no `backlogs/ghost.csv`
- **THEN** it is listed as skipped with the reason and nothing is created for it

### Requirement: Migration never loses data
The migration SHALL NOT overwrite an existing file and SHALL NOT change or remove anything in the older layout. It SHALL read each copied file back to check it.

#### Scenario: Target file exists
- **WHEN** `iam/user-stories.csv` already exists
- **THEN** it keeps its contents, is listed as skipped and the rest of `iam` is still copied

#### Scenario: Read-back differs
- **WHEN** a copied file does not read back the same
- **THEN** the system reports the file as failed and leaves the older layout in place

### Requirement: The older layout is not read
After this change the system SHALL read and write only the new layout. It SHALL detect the older layout and tell the user to migrate, without reading it as data.

#### Scenario: Older layout detected
- **WHEN** the data directory holds `backlogs/iam.csv` and no backlog folder
- **THEN** the portal lists no backlog and shows a message that names the Settings tab's migration

### Requirement: Paths named elsewhere in the specs
Where another spec of this project names a path such as `<store>/<backlog>.csv`, it SHALL be read as the fixed-name file of that backlog in its folder: `backlogs/` as `user-stories.csv`, `reviews/` as `user-stories/review.csv`, `proposals/` as `user-stories/proposals.csv`, and `diagrams/<backlog>/<slice>/` as `<backlog>/slices/<slice>/`, with `repo.json` and the context map at `<backlog>/` itself. A path `lexicons/<backlog>.csv` or `<backlog>/lexicon.csv` SHALL be read as the data folder's `lexicon.csv`, and `lexicon-suggestions/<backlog>.csv` or `<backlog>/lexicon/lexicon-suggestions.csv` as the data folder's `lexicon-suggestions.csv`.

#### Scenario: Older wording
- **WHEN** a spec says the review is `reviews/<backlog>.csv`
- **THEN** it means `<backlog>/user-stories/review.csv`

#### Scenario: Older lexicon wording
- **WHEN** a spec says the lexicon is `lexicons/<backlog>.csv`
- **THEN** it means `<data folder>/lexicon.csv`

### Requirement: The same layout inside a code base's .plans
The folder `.plans` of a code base SHALL hold the layout of this capability unchanged: one folder per backlog directly inside it, with the files and folders a backlog folder holds. No reader or writer SHALL treat it differently from any other data directory.

#### Scenario: Backlog in .plans
- **WHEN** a code base holds `.plans/iam/user-stories.csv`
- **THEN** `iam` is a backlog and its files are addressed by the same kinds as in any data directory

#### Scenario: Slices and context map
- **WHEN** a plan skill writes a slice for `iam` in that code base
- **THEN** it is written under `.plans/iam/slices/` as in any data directory

### Requirement: Files of the data folder
The data folder SHALL hold, directly inside it and next to the backlog folders, the files every backlog shares: `lexicon.csv` (see `backlog-lexicon`) and `lexicon-suggestions.csv` (see `lexicon-suggestions`), each when it exists. Neither file SHALL make the data folder or any folder a backlog. Shared logic SHALL build their paths in one place, as it does for a backlog's files. Copying a data folder (to another place, or to a code base's `.plans`) SHALL copy them with the backlog folders.

#### Scenario: Shared files beside the backlogs
- **WHEN** the data folder holds `iam/user-stories.csv`, `lexicon.csv` and `lexicon-suggestions.csv`
- **THEN** the backlogs are only `iam`, and the lexicon is `<data folder>/lexicon.csv`

#### Scenario: Copy keeps the lexicon
- **WHEN** the user copies the data folder to a new place
- **THEN** the new place holds `lexicon.csv` and `lexicon-suggestions.csv` with the same contents
