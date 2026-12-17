## ADDED Requirements

### Requirement: The jois-design skill runs the checkpoint and can read canvas comments
The `jois-design` `SKILL.md` SHALL list the canvas comment tools, under the exact names task 0.1 verified, in `allowed-tools`, and its `description` SHALL say that the loop stops for the user to look and correct before the review rounds, then runs up to 3 rounds, then asks one question about deletions. The skill SHALL bump `metadata.version` to 1.1.0 and `metadata.last_updated` to 2026-12-17.

#### Scenario: Description names the checkpoint
- **WHEN** `test_design_skill.py` reads the description
- **THEN** it asserts that the description names the user checkpoint (`check_toolkit.py` never reads descriptions)

#### Scenario: Comments tool allowed
- **WHEN** the skill's frontmatter is read
- **THEN** `allowed-tools` includes the comments read and reply and resolve tools
