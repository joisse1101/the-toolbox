## ADDED Requirements

### Requirement: One lexicon for the data folder
A data folder SHALL have at most one lexicon, the file `lexicon.csv` directly inside the data folder. Every backlog of the data folder SHALL use that one lexicon: the portal's Lexicon tab of any backlog, and every story skill (`jois-story-explore`, `jois-story-propose`, `jois-story-review`, `jois-story-plan`, `jois-story-design`, `jois-story-verify`), SHALL read and write only that file. No reader or writer SHALL read a `lexicon.csv` inside a backlog folder as a lexicon; only the merge of `lexicon-merge` reads one. A data folder without the file SHALL work without error, its lexicon SHALL be empty, and the file SHALL be created when the first term is saved.

#### Scenario: Same lexicon in every backlog
- **WHEN** the data folder holds the backlogs `iam` and `reports` and the file `lexicon.csv` with the term "User"
- **THEN** the Lexicon tab shows "User" whether `iam` or `reports` is open

#### Scenario: A term saved in one backlog is seen in the other
- **WHEN** the user adds the term "Dataset" while `iam` is open, then opens `reports`
- **THEN** the Lexicon tab of `reports` shows "Dataset", and `<data folder>/lexicon.csv` holds it

#### Scenario: No lexicon yet
- **WHEN** the data folder has no `lexicon.csv`
- **THEN** the Lexicon tab shows an empty list with no error, and saving a first term creates `<data folder>/lexicon.csv`

#### Scenario: Per-backlog file not read
- **WHEN** `iam/lexicon.csv` holds the term "Role" and `<data folder>/lexicon.csv` does not
- **THEN** neither the Lexicon tab nor any story skill's script shows "Role" as a term, and the lexicon checks of `jois-story-review` do not use it

#### Scenario: Skill writer targets the data folder
- **WHEN** `jois-story-propose` adds a term while working on the backlog `iam`
- **THEN** the term is written to `<data folder>/lexicon.csv` and `iam/` holds no new file

## REMOVED Requirements

### Requirement: Lexicon file per backlog
**Reason**: One lexicon per data folder replaces it, so a term means the same thing in every backlog and a moved story meets the same terms (issue #178).
**Migration**: Run the merge of `lexicon-merge` from the Lexicon tab once; it combines the per-backlog files into `<data folder>/lexicon.csv`.
