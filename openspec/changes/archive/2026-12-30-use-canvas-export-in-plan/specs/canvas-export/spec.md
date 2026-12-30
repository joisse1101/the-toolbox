# Spec Delta

## ADDED Requirements

### Requirement: Agents read the record of a pack
An agent that builds from a packed screen, or checks a page against one, SHALL read the pack's record first. It SHALL NOT take a part that the record names as missing for the design: a builder reports that part as unknown, and a checker gives no "not met" or "differs" verdict because of it.

#### Scenario: Building from an incomplete screen
- **WHEN** a task's screen is recorded as incomplete because `Mock.NavBar` does not draw
- **THEN** the task agent builds the rest, takes the navigation bar's name and settings from the screen's source, and reports that its look could not be read

#### Scenario: Checking against an incomplete screen
- **WHEN** a page shows a navigation bar and the packed screen is recorded as not drawing it
- **THEN** the validate and review agents report that part as not checked, with the record as the reason

### Requirement: Agents see a packed screen as it was drawn
An agent that compares a page with a packed screen SHALL open the screen through a local web server, because its values and components are filled in when it opens. An agent that only reads SHALL take texts, sample data, component names and settings from the screen's source, its script included.

#### Scenario: Comparing a list
- **WHEN** a packed screen fills a list of three rows from its script
- **THEN** the review agent compares the page with the three rows it sees in the opened screen, and not with the `{{ }}` text of the source

#### Scenario: Browser not available
- **WHEN** the agent cannot open a browser
- **THEN** it reads the source and says that it did not see the screen drawn
