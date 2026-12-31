# Spec Delta

## MODIFIED Requirements

### Requirement: Headless sessions are narrowed and pinned
The rule SHALL tell Claude to start a headless session (`claude -p`) with `--model sonnet`, `--disable-slash-commands` and `--strict-mcp-config`, and to name the tools it needs with `--allowedTools`. It SHALL NOT tell Claude to use `--bare`, because `--bare` reads no login and needs an API key. The one exception SHALL be a session that `/jois-code:run-slices` or `/jois-code:run-changes` starts: it keeps its skills and uses the model that command names.

#### Scenario: Headless run
- **WHEN** Claude starts a headless session
- **THEN** the rule SHALL direct it to include `--model sonnet`, `--disable-slash-commands` and `--strict-mcp-config`

#### Scenario: Slice session
- **WHEN** `/jois-code:run-slices` starts the session of a slice
- **THEN** the rule SHALL allow it to start without `--disable-slash-commands` and with the model that command names

#### Scenario: Change session
- **WHEN** `/jois-code:run-changes` starts the session of a change
- **THEN** the rule SHALL allow it to start without `--disable-slash-commands` and with the model that command names
