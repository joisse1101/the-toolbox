## MODIFIED Requirements

### Requirement: The table lists the slice's design copies
The table SHALL list `slices/<slice>/designs/`, written by `jois-story-plan`, as `committed` and `removed by archive`. The printed `.gitignore` block SHALL re-include the folder and ignore every `.dc.html` file in it, so a copy that carries a claude.ai reference never reaches git.

#### Scenario: Row of the design folder
- **WHEN** the table is read
- **THEN** it lists `slices/<slice>/designs/` with `jois-story-plan` as the writer, `committed`, and `removed by archive`

#### Scenario: Copies stay untracked
- **WHEN** a mock `.plans/` tree holds a slice with a `designs/` folder of `a.html`, `b.html` and `design-system.css`, the printed block is the repo's `.gitignore`, and `git status --porcelain --untracked-files=all` runs
- **THEN** it lists all three files of `designs/` as untracked and not ignored

#### Scenario: Flagged and raw copies stay ignored
- **WHEN** the same `designs/` folder also holds `c.dc.html`
- **THEN** `git status --porcelain --untracked-files=all` does not list `c.dc.html`, and `git check-ignore` reports it as ignored
