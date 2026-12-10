## MODIFIED Requirements

### Requirement: Writer script
The toolkit SHALL contain `toolkit/skills/jois-story-propose/write-lexicon.mjs`, run with Node from the skill's own folder as `node <skill folder>/write-lexicon.mjs <backlog name>` with a JSON array of term items on standard input. It SHALL accept the backlog name only (validated by the file store's name rules, and the backlog MUST exist in the data folder) and no output path: the target is always the data folder's one lexicon, `<data folder>/lexicon.csv` (see `backlog-lexicon`). The backlog name SHALL say which backlog the skill works on and SHALL NOT change the target. It SHALL write nothing unless every item is valid, SHALL report all problems found in one run naming each item by its position, and SHALL NOT leave a partly written file. It SHALL write nothing while a backlog folder of the data folder still holds a `lexicon.csv` or `lexicon/lexicon-suggestions.csv` that waits for the merge (see `lexicon-merge`), and its message SHALL name the Lexicon tab's merge. It SHALL never remove a term and SHALL never write a backlog's `user-stories.csv`, proposals or review file.

#### Scenario: Valid input
- **WHEN** valid terms are sent for the backlog `iam`
- **THEN** they are in `<data folder>/lexicon.csv` and `iam/user-stories.csv` is byte-for-byte unchanged

#### Scenario: Unknown backlog
- **WHEN** the backlog is not in the data folder
- **THEN** nothing is written and the message says the backlog was not found

#### Scenario: Several problems at once
- **WHEN** item 1 has no definition and item 2 names a missing parent
- **THEN** nothing is written and both problems are reported, each naming its item

#### Scenario: Merge waiting
- **WHEN** `reports/lexicon.csv` still exists and valid terms are sent for `iam`
- **THEN** nothing is written and the message says to run the merge in the Lexicon tab first
