# Spec Delta

## MODIFIED Requirements

### Requirement: Run isolates a blocked change
A change is blocked when a stop of the one-change form holds for it, or when files that are not archive's own are left uncommitted after its archive. The run SHALL then commit its uncommitted files, its change folder included, on `feat/<name>` as `chore(<name>): wip, run stopped at <stage>`, even while checks fail. It SHALL stage by explicit path, never another change's folder, and SHALL log the choice in `decisions.md`.

#### Scenario: Blocked task with edits
- **WHEN** apply of `add-a` reports `blocked:` and leaves edited files
- **THEN** `feat/add-a` ends in a `wip` commit, `add-b`, which depends on it, is skipped, and `add-c`, which does not, runs on a branch that holds none of those edits

#### Scenario: Archive did not commit
- **WHEN** archive of `add-a` leaves only its own moved folder and synced specs uncommitted
- **THEN** the run commits them without `wip` in the subject, and `add-a` is done

#### Scenario: Other file left after archive
- **WHEN** an edit to a file that is not archive's own is left after archive of `add-a`
- **THEN** `add-a` is blocked at archive, and the choice is logged in the archived `decisions.md` without a permission prompt
