## MODIFIED Requirements

### Requirement: One table lists every file under the data folder
The toolkit SHALL keep one table of the files written under the data folder: those directly inside the data folder (written `<data folder>/<file>`) and those under `<data folder>/<backlog>/`. Each row SHALL give the path pattern, the skill, command or portal that writes it, and one lifecycle: `committed`, `local`, `user decides`, or `removed by archive`. `removed by archive` SHALL mean removed by archive's cleanup mode after the slice's PR merges. No skill or command SHALL hold its own copy of the table. The `.gitignore` block printed from the table SHALL re-include the committed files of both levels.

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
- **THEN** it says the file stays after archive and is removed by archive's cleanup mode once the PR has merged

#### Scenario: Gitignore block
- **WHEN** the printed `.gitignore` block is built from the table
- **THEN** `review-comments.md` is not re-included, so git keeps ignoring it

#### Scenario: Shared lexicon committed
- **WHEN** the printed `.gitignore` block is built for a data folder `.plans`
- **THEN** it re-includes `.plans/lexicon.csv` and does not re-include `.plans/lexicon-suggestions.csv`
