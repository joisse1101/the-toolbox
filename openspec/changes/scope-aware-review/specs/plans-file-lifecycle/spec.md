# Spec Delta

## MODIFIED Requirements

### Requirement: One table lists every file under the data folder
The toolkit SHALL keep one table of the files written under `<data folder>/<backlog>/`. Each row SHALL give the path pattern, the skill, command or portal that writes it, and one lifecycle: `committed`, `local`, `user decides`, or `removed by archive`. `removed by archive` SHALL mean removed by archive's cleanup mode after the slice's PR merges. No skill or command SHALL hold its own copy of the table.

#### Scenario: Rows of the table
- **WHEN** the table is read
- **THEN** it lists `user-stories.csv`, `lexicon.csv`, `backlog.json`, `context-map.json`, `context-map.md`, `slices/<slice>/ARCHIVED.md` and `slices/<slice>/source.json` as `committed`
- **AND** `user-stories/proposals.csv`, `user-stories/review.csv`, `user-stories/review.csv.decided` and `lexicon/lexicon-suggestions.csv` as `local`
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
- **THEN** it names `decisions.md`, says archive's cleanup mode removes it, and links to the table

#### Scenario: Triage command names its file
- **WHEN** a reader opens the `jois-code:triage` command file
- **THEN** it names `review-comments.md`, says archive's cleanup mode removes it, and links to the table
