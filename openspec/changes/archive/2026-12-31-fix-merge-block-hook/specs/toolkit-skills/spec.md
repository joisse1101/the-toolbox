# Spec Delta

## ADDED Requirements

### Requirement: Guard hooks work when bash runs them
Claude Code runs a hook's command in bash. The hook of every toolkit command and agent SHALL reach PowerShell exactly as its file writes it, so that it blocks and allows the same calls as its pattern does. A hook SHALL hold no text that bash changes inside double quotes.

#### Scenario: Merge call through bash
- **WHEN** bash runs the hook of `write-pr`, `update-pr` or `land` with a tool call whose command is `gh pr merge 5`
- **THEN** the hook SHALL exit with code 2 and print its message

#### Scenario: Quoted full path through bash
- **WHEN** bash runs one of those hooks with the command `"C:\Program Files\glab\glab.exe" mr merge 5`
- **THEN** the hook SHALL exit with code 2

#### Scenario: Release deletion through bash
- **WHEN** bash runs the hook of `write-release` with the command `gh release delete v1.2.0`
- **THEN** the hook SHALL exit with code 2

#### Scenario: Ordinary call through bash
- **WHEN** bash runs one of those hooks with the command `gh pr view 5`
- **THEN** the hook SHALL exit with code 0

### Requirement: Every guard hook is tested through bash
The toolkit's tests SHALL find the hooks of all commands and agents by themselves and SHALL fail for a hook that bash would change, on every platform. Where PowerShell is installed they SHALL also run each hook through bash with at least one call it blocks and one it allows. The tests SHALL send only made-up tool calls and SHALL NOT run the commands named in them.

#### Scenario: New hook with a double backslash
- **WHEN** a contributor adds a hook whose pattern holds two backslashes in a row
- **THEN** a test SHALL fail and name the file

#### Scenario: New hook without test calls
- **WHEN** a contributor adds a command or agent with a hook and gives it no blocked and allowed call
- **THEN** a test SHALL fail and name the file

#### Scenario: No PowerShell on the machine
- **WHEN** the tests run where PowerShell is not installed
- **THEN** the runs through PowerShell SHALL be skipped with a reason, and the check of what bash hands over SHALL still run
