## ADDED Requirements

### Requirement: The plan skill reads the terms a slice uses
The `jois-story-plan` skill SHALL ship `read-slice-terms.mjs <backlog> --slice <slice> [--glossary <path>]`, a read-only script that `/jois-code:archive` runs and the plan skill itself does not. It SHALL read the slice's `source.json`, the stories it names from the backlog (Title, User Story and User Acceptance Criteria) and the backlog's `lexicon.csv`, and print the slice's Epic and each lexicon term the stories use, in lexicon order, with its parent, its definition on one line, its anchor and the story Titles that use it. With `--glossary`, it SHALL report each term as `exists` or `missing` by a `###` heading equal to the term ignoring case, and compute each anchor against the file's real headings. With no `lexicon.csv` it SHALL say so and exit with code 0. It SHALL write no file.

#### Scenario: Terms of the sample slice
- **WHEN** the script runs for `habits --slice streaks` with a lexicon holding Habit, Streak, Best streak and Focus session
- **THEN** it prints Habit, Streak and Best streak and not Focus session

#### Scenario: Glossary given
- **WHEN** `--glossary wiki/Glossary.md` names a file with a `### Streak` heading
- **THEN** Streak is reported `exists` and the other terms `missing`

#### Scenario: No lexicon
- **WHEN** the backlog folder holds no `lexicon.csv`
- **THEN** the script prints that the backlog has no lexicon and exits with code 0

### Requirement: The term reader matches whole terms, longest first
A term SHALL match case-insensitively as a whole word (letters and digits of any script), as written or with a plural `s`, `es` or `y` to `ies` ending or a possessive `'s`, with any whitespace or a hyphen between its words. A longer term SHALL be matched first, and a shorter term SHALL NOT match inside a longer term's match. The script SHALL skip and report a lexicon row with an empty name or definition and a second row with the same name. A story id of `source.json` that is not in the backlog SHALL be an error.

#### Scenario: Shorter term inside a longer one
- **WHEN** the only use is "best streak"
- **THEN** the script reports `Best streak` and not `Streak`

#### Scenario: Plural and hyphen
- **WHEN** a story says "habits" and the lexicon holds `Habit`, or says "check-off" and the lexicon holds `Check off`
- **THEN** the script reports the term

#### Scenario: Unknown story
- **WHEN** `source.json` names a story id the backlog does not hold
- **THEN** the script exits with code 1 and names the id
