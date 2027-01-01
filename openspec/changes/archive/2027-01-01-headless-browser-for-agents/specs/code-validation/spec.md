# Spec Delta

## ADDED Requirements

### Requirement: Validator opens pages only in the headless shell
The `code-validator` agent SHALL open every page in `chromium-headless-shell`, through the `playwright-cli` settings file the toolkit ships, with whichever form of the tool its browser check chose. It SHALL look for the file in the user's installed commands first and in the project's installed commands second. It SHALL NOT start or attach to an installed Chrome or Edge.

#### Scenario: Tool on the path
- **WHEN** `playwright-cli --version` succeeds and the agent opens a page
- **THEN** the page SHALL open in `chromium-headless-shell`

#### Scenario: Project-local fallback form
- **WHEN** only `npx --no -- playwright-cli` works and the agent opens a page
- **THEN** the page SHALL open in `chromium-headless-shell` with the same settings file

#### Scenario: Toolkit installed in the project only
- **WHEN** the settings file is not among the user's installed commands and is among the project's
- **THEN** the agent SHALL use the project's file

### Requirement: Validator's hook refuses another browser
The agent's Bash hook SHALL refuse a `playwright-cli` call that opens a page without the shipped settings file directly after `open`, that attaches to a running browser, or that names another browser, in both forms of the tool. The refusal SHALL state the form to use.

#### Scenario: Open without the settings file
- **WHEN** the agent runs `playwright-cli open http://127.0.0.1:8000/` or the same through `npx --no --`
- **THEN** the hook SHALL refuse the call and no browser SHALL start

#### Scenario: Another browser named beside the settings file
- **WHEN** the agent passes the settings file and also `--browser=msedge`
- **THEN** the hook SHALL refuse the call

#### Scenario: Other calls of the tool
- **WHEN** the agent runs `playwright-cli --version`, `click`, `eval`, `resize` or `close`
- **THEN** the hook SHALL allow the call

### Requirement: Missing headless shell gives could not test
When the headless shell or the settings file is missing, the agent SHALL stop its browser checks and make each claim that needs a page `could not test`, with the failure text and an install hint. It SHALL install nothing and start no other browser. Backend claims SHALL still be tested, and an end-to-end claim that needs a page SHALL follow the rule for a missing browser tool.

#### Scenario: Headless shell not installed
- **WHEN** opening a page fails because `chromium-headless-shell` is not installed
- **THEN** the claim SHALL be `could not test` with the reason `headless shell not installed`, and the hint SHALL be `install-browser chromium-headless-shell`, run through the form of the tool that the agent used

#### Scenario: Settings file not installed
- **WHEN** the settings file is in neither installed location
- **THEN** the claim SHALL be `could not test` with the reason `browser settings file not found`, and the hint SHALL name the installer command that installs it
