# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: The design files are committed and kept by archive`
- TO: `### Requirement: The design links stay local and the story index is committed`

## MODIFIED Requirements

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
