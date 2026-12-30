# Spec Delta

## ADDED Requirements

### Requirement: The block lets the packed design copies into git
The table SHALL list `slices/<slice>/designs/`, written by `jois-story-plan`, as `committed` and `removed by archive`. The printed `.gitignore` block SHALL re-include the folder with everything in it, the `.dc.html` files and the folders below it included. The export script keeps private links out of the folder, so the block does not have to.

#### Scenario: Row of the design folder
- **WHEN** the table is read
- **THEN** it lists `slices/<slice>/designs/` with `jois-story-plan` as the writer, `committed`, and `removed by archive`

#### Scenario: Packed copies are not ignored
- **WHEN** a mock `.plans/` tree holds a slice with `designs/mock-pages/a.dc.html`, `designs/mock-pages/_runtime/support.js` and `designs/mock-pages/pack.json`, the printed block is the repo's `.gitignore`, and `git status --porcelain --untracked-files=all` runs
- **THEN** it lists all three files as untracked and not ignored

#### Scenario: Older block
- **WHEN** the repo's `.gitignore` is the printed block followed by the older line `.plans/*/slices/*/designs/*.dc.html`
- **THEN** git lists `designs/mock-pages/a.dc.html` as untracked, and still ignores a raw `designs/a.dc.html`

#### Scenario: Archived slice
- **WHEN** an archived slice's folder holds a `designs/` folder
- **THEN** git ignores it, as it ignores every other file of an archived slice

## REMOVED Requirements

### Requirement: The table lists the slice's design copies
**Reason**: The block ignored `.dc.html` copies, which is the form the canvas export gives.
**Migration**: "The block lets the packed design copies into git". A project with the older block needs no change: the line that ends in `/designs/*.dc.html` does not match a file in a canvas's folder.
