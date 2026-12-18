## MODIFIED Requirements

### Requirement: Each page approved before it is written
The command SHALL print each drafted page in full, together with its Home link and its sidebar link as one diff, before its question, and SHALL handle one page at a time, drafting and writing the next page only after the current one is printed and answered, and SHALL ask one question per page with three answers: write it, change it or skip it. Only an answer given after the print, in reply to that question, SHALL count; an answer given earlier, such as in the prompt of a headless run, SHALL NOT count. A write SHALL create the page first and add both links only once the page exists. A change request SHALL redraft the page and ask again. A skip, or no answer after the print, SHALL write neither the page nor its links, and the command SHALL report the page `skipped (declined)` and say to run the command interactively. The Home link SHALL go after the last link line of a `##` section whose heading starts with `Contributing` (in any letter case), directly under that heading after one blank line when the section holds no link line, else after the last link line of the file, and the command SHALL NOT add a heading to Home. The sidebar link SHALL go after the last link to a page directly in the contributing folder, in that link's form, else directly under the sidebar's group line whose label is `Contributing` (in any letter case) when the sidebar has one, as a top-level link, else directly after the last link line of the file, with no blank line, in the form of the sidebar's own links. Both appends SHALL change no other line and SHALL use the file's own line ending.

#### Scenario: All pages approved
- **WHEN** the user approves all three pages
- **THEN** the three pages SHALL exist, each linked once from `wiki/Home.md` and once from `wiki/_Sidebar.md`

#### Scenario: Headless run with no answers
- **WHEN** the command runs with no answer to any question
- **THEN** it SHALL write nothing and `git status` SHALL be unchanged

#### Scenario: Answers given in the prompt of a headless run
- **WHEN** answers are given in the prompt of a headless run
- **THEN** the command SHALL write nothing, SHALL report each page `skipped (declined)` and `git status` SHALL be unchanged

#### Scenario: One page skipped
- **WHEN** the user skips the testing page and approves the others
- **THEN** the testing page and its links SHALL NOT exist and the docs check SHALL still pass after the routing row

#### Scenario: First page in a sorted starter wiki
- **WHEN** the wiki holds only the sorted starter `Home.md` and `_Sidebar.md`, whose `## Contributing` section and `**Contributing**` group hold no link, and the user approves the setup page
- **THEN** the Home link SHALL sit directly under `## Contributing`, the sidebar link SHALL sit directly under `**Contributing**`, and the sorting checks of the docs checker SHALL pass
