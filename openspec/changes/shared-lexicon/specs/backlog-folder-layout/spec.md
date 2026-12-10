## ADDED Requirements

### Requirement: Files of the data folder
The data folder SHALL hold, directly inside it and next to the backlog folders, the files every backlog shares: `lexicon.csv` (see `backlog-lexicon`) and `lexicon-suggestions.csv` (see `lexicon-suggestions`), each when it exists. Neither file SHALL make the data folder or any folder a backlog. Shared logic SHALL build their paths in one place, as it does for a backlog's files. Copying a data folder (to another place, or to a code base's `.plans`) SHALL copy them with the backlog folders.

#### Scenario: Shared files beside the backlogs
- **WHEN** the data folder holds `iam/user-stories.csv`, `lexicon.csv` and `lexicon-suggestions.csv`
- **THEN** the backlogs are only `iam`, and the lexicon is `<data folder>/lexicon.csv`

#### Scenario: Copy keeps the lexicon
- **WHEN** the user copies the data folder to a new place
- **THEN** the new place holds `lexicon.csv` and `lexicon-suggestions.csv` with the same contents

## MODIFIED Requirements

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

### Requirement: Paths named elsewhere in the specs
Where another spec of this project names a path such as `<store>/<backlog>.csv`, it SHALL be read as the fixed-name file of that backlog in its folder: `backlogs/` as `user-stories.csv`, `reviews/` as `user-stories/review.csv`, `proposals/` as `user-stories/proposals.csv`, and `diagrams/<backlog>/<slice>/` as `<backlog>/slices/<slice>/`, with `repo.json` and the context map at `<backlog>/` itself. A path `lexicons/<backlog>.csv` or `<backlog>/lexicon.csv` SHALL be read as the data folder's `lexicon.csv`, and `lexicon-suggestions/<backlog>.csv` or `<backlog>/lexicon/lexicon-suggestions.csv` as the data folder's `lexicon-suggestions.csv`.

#### Scenario: Older wording
- **WHEN** a spec says the review is `reviews/<backlog>.csv`
- **THEN** it means `<backlog>/user-stories/review.csv`

#### Scenario: Older lexicon wording
- **WHEN** a spec says the lexicon is `lexicons/<backlog>.csv`
- **THEN** it means `<data folder>/lexicon.csv`
