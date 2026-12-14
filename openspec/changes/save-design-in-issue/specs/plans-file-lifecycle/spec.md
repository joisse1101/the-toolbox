# Spec Delta

## ADDED Requirements

### Requirement: The table lists the slice's design copies
The table SHALL list `slices/<slice>/designs/`, written by `jois-story-plan`, as `local` and `removed by archive`. The printed `.gitignore` block SHALL NOT re-include it or any file in it, so the copies of the artboards never reach git and do not drift from the code once it is merged.

#### Scenario: Row of the design folder
- **WHEN** the table is read
- **THEN** it lists `slices/<slice>/designs/` with `jois-story-plan` as the writer, `local`, and `removed by archive`

#### Scenario: Copies stay untracked
- **WHEN** a mock `.plans/` tree holds a slice with a `designs/` folder of two files, the printed block is the repo's `.gitignore`, and `git status --porcelain --untracked-files=all` runs
- **THEN** it lists neither file of `designs/`
