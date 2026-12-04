## MODIFIED Requirements

### Requirement: Scope limited to skill, command and rule folders
The installer SHALL write only inside the chosen skills, commands, rules and agents folders, plus the one key `CLAUDE_CODE_SUBAGENT_MODEL` in the `env` object of the chosen scope's Claude Code `settings.json` (and a backup copy of that file), as the `toolkit-subagent-model` capability describes. It SHALL NOT modify any other Claude Code setting, any hook, any environment variable such as PATH, or any other configuration. It MAY print a message that asks the user to add the toolbox's `bin/` folder to PATH.

#### Scenario: Settings untouched
- **WHEN** an uninstall completes, or an install that names a skill, command, rule or agent completes
- **THEN** `settings.json` files SHALL be unchanged

#### Scenario: Other settings untouched
- **WHEN** a full install completes
- **THEN** every `settings.json` key other than `env.CLAUDE_CODE_SUBAGENT_MODEL` SHALL be unchanged

#### Scenario: PATH untouched
- **WHEN** any install or uninstall completes
- **THEN** the user's PATH value SHALL be unchanged

## ADDED Requirements

### Requirement: Full global install asks the user to add bin to PATH
A full install at global scope SHALL end with a message that gives the path of the `bin/` folder next to the installer's own checkout, the one command that adds it to the user's PATH, and the command `jois-protect doctor` to run afterwards. The installer SHALL print the command and SHALL NOT run it. The message SHALL NOT appear when that `bin/` folder is already on PATH, nor for `-List`, `-Uninstall`, an install that names one item, or a project-scope install. When the installer runs from a git worktree, the message SHALL add a warning that the worktree may be deleted and that the main checkout's `bin/` is the better choice. The message SHALL NOT change the installer's exit code.

#### Scenario: Full global install, bin not on PATH
- **WHEN** a full global install completes and `bin/` is not on PATH
- **THEN** the output SHALL end with the path of `bin/`, the add-to-PATH command and the `jois-protect doctor` hint, and PATH SHALL be unchanged

#### Scenario: Bin already on PATH
- **WHEN** a full global install completes and `bin/` is already on PATH
- **THEN** the output SHALL hold no PATH message

#### Scenario: Run from a worktree
- **WHEN** the installer runs from a checkout under a `.trees` folder
- **THEN** the message SHALL warn that the worktree may be deleted and name the main checkout's `bin/`

#### Scenario: List and uninstall stay quiet
- **WHEN** the installer runs with `-List` or `-Uninstall`
- **THEN** the output SHALL hold no PATH message
