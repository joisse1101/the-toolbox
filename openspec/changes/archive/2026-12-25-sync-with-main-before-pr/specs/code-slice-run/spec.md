# Spec Delta

## ADDED Requirements

### Requirement: Run stops when the PR stage cannot sync the branch
When write-pr or update-pr stops on a rebase conflict, on uncommitted changes or on a failed test run, the run SHALL stop, show what that command reported, and start no fix round. Running it again SHALL start at the stage the slice folder shows.

#### Scenario: Conflict in the PR stage
- **WHEN** the run reaches write-pr and the rebase conflicts
- **THEN** the run stops, names the conflicting files and starts no other stage

#### Scenario: Tests fail after the rebase
- **WHEN** the tests that write-pr runs after its rebase fail
- **THEN** the run stops, shows the failing output and does not start apply in fix mode

### Requirement: Run accepts a record after an unchanged rebase
The run SHALL count the tested commit of a slice as current after the PR stage rebased the branch, when the rebase left the commits up to and including it unchanged and only paths that change no code were committed after it. Otherwise the record SHALL be out of date, as for any other code change.

#### Scenario: Run again after the rebase
- **WHEN** write-pr rebased the branch of a reduced slice without changing a commit, the user did not type the word, and the run starts again
- **THEN** the run goes to the PR stage and does not say that the slice must be restored

#### Scenario: Commit changed by hand
- **WHEN** the tested commit was amended with a code change
- **THEN** the record is out of date
