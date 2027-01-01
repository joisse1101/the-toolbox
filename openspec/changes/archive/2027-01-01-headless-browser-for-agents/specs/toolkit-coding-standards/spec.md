# Spec Delta

## ADDED Requirements

### Requirement: Headless browser rule loads in every session
The toolkit SHALL provide a rule `jois-test-headless-browser` at `toolkit/rules/jois-test-headless-browser.md`, with `metadata.version` and `metadata.last_updated` and no `paths:` frontmatter, because a one-off browser check often touches no code file. The toolkit check SHALL list it among the unscoped rules.

#### Scenario: Rule loads without touching code
- **WHEN** a session opens a page from an inline command and has touched no file
- **THEN** the rule SHALL already be loaded

#### Scenario: Rule gains paths
- **WHEN** `check_toolkit.py` runs and the rule has `paths:` frontmatter
- **THEN** it SHALL fail and name the file

### Requirement: One-off browser checks use the headless shell
The rule SHALL tell Claude to open pages in `chromium-headless-shell` by default, in any one-off script or command. When the headless shell is missing, Claude SHALL say so, give the install hint and not fall back to full Chrome or Edge. The rule SHALL give the reason: each new Chrome or Edge profile can cause a failed Windows sign-in, and enough of them lock the account.

#### Scenario: One-off script
- **WHEN** Claude writes a script that takes a screenshot of a page
- **THEN** the script SHALL start `chromium-headless-shell`

#### Scenario: Headless shell missing
- **WHEN** the headless shell is not installed
- **THEN** Claude SHALL report the check as not done with the install hint, and SHALL NOT start full Chrome or Edge in its place

### Requirement: Full Chrome is started once and reused
The rule SHALL allow full Chrome or Edge only when the check needs something the headless shell does not have. Claude SHALL then start it once, reuse that one browser for every page of the check, and never start it in a loop or once per test.

#### Scenario: Check needs full Chrome
- **WHEN** a check of a browser extension needs full Chrome on five pages
- **THEN** Claude SHALL start Chrome once and open the five pages in it
