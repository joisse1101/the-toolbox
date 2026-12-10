## ADDED Requirements

### Requirement: One suggestions file for the data folder
A data folder SHALL have at most one lexicon suggestions file, `lexicon-suggestions.csv` directly inside the data folder, holding the suggestions for its one lexicon (see `backlog-lexicon`). The portal SHALL reach it through its own route, not through a backlog's file kind. The columns, matched by header name ignoring case, SHALL be `Term`, `Action` (`rename`, `delete` or `edit`), `New name` (a rename only), `Add to Avoid` (`;`-separated words, a rename only), `Reason`, `Status` (`open`, `applied` or `dismissed`; anything else reads as `open`) and `Edit` (an `edit` row only: the fields it changes, each with its old and new value, as JSON). A row whose `Action` is not `rename`, `delete` or `edit` SHALL be kept in the file and not shown. A data folder without the file SHALL work without error, and the file SHALL be created when the first suggestion is written. An unknown column SHALL be kept unchanged when the file is saved. No reader SHALL read a `lexicon/lexicon-suggestions.csv` inside a backlog folder as suggestions; only the merge of `lexicon-merge` reads one.

#### Scenario: No file yet
- **WHEN** the data folder has no `lexicon-suggestions.csv`
- **THEN** the Lexicon tab shows no suggestions and no error

#### Scenario: Same suggestions in every backlog
- **WHEN** `suggest-lexicon.mjs` writes a rename of "Role" while working on `iam`, and the user opens the Lexicon tab of `reports`
- **THEN** the tab of `reports` shows the open rename, and the row is in `<data folder>/lexicon-suggestions.csv`

#### Scenario: Unknown column kept
- **WHEN** the file has an extra column and the user dismisses a suggestion
- **THEN** the saved file still holds that column with its values

## REMOVED Requirements

### Requirement: Suggestions file per backlog
**Reason**: The lexicon is one file per data folder (see `backlog-lexicon`), so its suggestions are too.
**Migration**: The merge of `lexicon-merge` appends the rows of each per-backlog suggestions file to `<data folder>/lexicon-suggestions.csv`.
