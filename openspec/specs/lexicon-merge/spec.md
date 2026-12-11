# lexicon-merge Specification

## Purpose
Combines the per-backlog lexicon and suggestions files of a data folder from an earlier version into the data folder's one lexicon, once, after the user settles every term two backlogs define differently.

## Requirements

### Requirement: Merge waits while per-backlog lexicon files exist
The system SHALL treat a data folder as waiting for the merge while any backlog folder in it holds `lexicon.csv` or `lexicon/lexicon-suggestions.csv`. While it waits, the portal's Lexicon tab SHALL show the merge panel in place of the term list and form, and SHALL NOT let the user edit terms or apply suggestions. The skills' lexicon writers SHALL refuse to write (see `lexicon-writer` and `lexicon-suggestions`), and the skills' readers SHALL say that the merge waits. A data folder with no such file SHALL NOT show the panel.

#### Scenario: Panel shown
- **WHEN** `iam/lexicon.csv` exists and the user opens the Lexicon tab of any backlog
- **THEN** the tab shows the merge panel and no term form

#### Scenario: Nothing to merge
- **WHEN** no backlog folder holds a lexicon or suggestions file
- **THEN** the Lexicon tab shows the data folder's lexicon with no merge panel

### Requirement: Merge plan lists every differing term
The merge SHALL read, as its sources, the data folder's `lexicon.csv` when it exists and each backlog's `lexicon.csv`, in that order, the backlogs sorted by name. Two terms SHALL be the same term when their names are equal ignoring case. Two versions of a term SHALL differ when, after trimming and collapsing runs of white space, their `Definition`, `Part of` or `Notes` differ, or their `Avoid` lists differ as sets of words ignoring case and order. A difference only in the case of the name, or only in a column the lexicon does not know, SHALL NOT make a conflict; the version of the first source in order SHALL then be kept. The plan SHALL list every term with two or more differing versions, and for each version its fields and the backlogs (or the data folder) that hold it. The plan SHALL also give the number of terms the merged lexicon will hold, the number of suggestion rows it will carry over, and the problems the merged lexicon will have under the term rules of `backlog-lexicon` (a missing parent, a cycle, an avoided word that is a term name). Building the plan SHALL write nothing.

#### Scenario: Same definition, no conflict
- **WHEN** `iam/lexicon.csv` and `reports/lexicon.csv` both define "User" as "A person with a login." with the same Avoid words in another order
- **THEN** the plan lists no conflict for "User" and counts it once

#### Scenario: Two definitions
- **WHEN** `iam` defines "Role" as "A set of permissions." and `reports` defines it as "A job title."
- **THEN** the plan lists "Role" with both versions, the first naming `iam` and the second naming `reports`

#### Scenario: Three backlogs, two versions
- **WHEN** `a`, `b` and `c` define "Team", and `a` and `c` hold the same version
- **THEN** the plan lists "Team" with two versions, one naming `a` and `c`, the other naming `b`

#### Scenario: Case of the name only
- **WHEN** `iam` holds "user" and `reports` holds "User" with the same fields
- **THEN** no conflict is listed and the merged term is named "user", from `iam`

#### Scenario: Rule problem reported
- **WHEN** `iam` lists "customer" as an Avoid word of "User" and `reports` defines the term "Customer"
- **THEN** the plan reports that "customer" is avoided but is a term name, and does not count it as a conflict

### Requirement: Merge writes nothing until every conflict is settled
The merge SHALL write only when the request gives, for every conflict of the plan, the one version to keep, and when the sources still give the same plan. A request that leaves a conflict without a choice, names a version that does not exist, or meets sources that changed since the plan SHALL be refused, naming each unsettled term, and SHALL write nothing. The portal SHALL show each conflict with its versions side by side and SHALL enable the merge button only when each conflict has a chosen version.

#### Scenario: One conflict open
- **WHEN** the plan lists "Role" and "Team" and the request chooses a version for "Role" only
- **THEN** the merge is refused naming "Team", and no file in the data folder changes

#### Scenario: Button waits
- **WHEN** the panel shows two conflicts and the user has chosen a version of one
- **THEN** the merge button is disabled

#### Scenario: Sources changed
- **WHEN** a per-backlog lexicon changes between the plan and the request
- **THEN** the merge is refused, says the lexicons changed, and nothing is written

### Requirement: Merge result
When it writes, the merge SHALL write `<data folder>/lexicon.csv` holding every term of every source once, in the order each first appears across the sources, each conflict as the chosen version and every other term as the first source's version, with the lexicon's columns followed by every unknown column of any source. It SHALL append to `<data folder>/lexicon-suggestions.csv` every row of each backlog's `lexicon/lexicon-suggestions.csv`, keeping the rows already there and skipping a row whose cells are all equal to a row already in the file. It SHALL write each file in one step, so neither is left partly written. After both are written, it SHALL rename each per-backlog source file it merged to `lexicon.merged.csv` or `lexicon/lexicon-suggestions.merged.csv` (with `-2`, `-3`, ... before `.csv` when that name is taken), so the data folder stops waiting and the user keeps the originals. The merge SHALL NOT change any other file. A merge run again after a partial failure SHALL give the same result as one full run.

#### Scenario: Merged file
- **WHEN** the user chooses the `iam` version of "Role" and merges
- **THEN** `<data folder>/lexicon.csv` holds "Role" as "A set of permissions." once, and every other term of `iam` and `reports` once

#### Scenario: Originals kept under a new name
- **WHEN** the merge writes
- **THEN** `iam/lexicon.csv` is now `iam/lexicon.merged.csv` with the same bytes, and the Lexicon tab shows the merged lexicon with no panel

#### Scenario: Suggestions carried over
- **WHEN** `iam/lexicon/lexicon-suggestions.csv` holds one open rename of "Role"
- **THEN** `<data folder>/lexicon-suggestions.csv` holds that row after the merge, and the Lexicon tab shows it

#### Scenario: Rerun after a failed rename
- **WHEN** the merge wrote the data folder's files but could not rename `reports/lexicon.csv`, and the user merges again
- **THEN** no conflict is listed for terms already merged, no suggestion row is added twice, and `reports/lexicon.csv` is renamed

#### Scenario: Only one backlog
- **WHEN** only `iam` holds a lexicon file
- **THEN** the plan lists no conflict and the merge copies its terms to `<data folder>/lexicon.csv`
