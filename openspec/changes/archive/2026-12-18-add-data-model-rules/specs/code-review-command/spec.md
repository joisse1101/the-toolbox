# Spec Delta

## ADDED Requirements

### Requirement: Review runs the data-model check when a schema changed
When the diff under review adds or changes a database schema, review SHALL dispatch `data-model-reviewer` with the changed schema files and print its findings as a third part of the report, in the agent's own wording. A diff counts as a schema change when a changed line holds `CREATE TABLE`, `ALTER TABLE`, `CREATE INDEX`, a Drizzle table call or a file under a `migrations` folder.

#### Scenario: Diff adds a table in a Python string
- **WHEN** the diff adds `CREATE TABLE` text inside a `.py` file
- **THEN** review SHALL dispatch `data-model-reviewer` on that file and print its findings as the third part

#### Scenario: Diff touches no schema
- **WHEN** no changed line matches a schema pattern
- **THEN** review SHALL NOT dispatch the agent and its first line SHALL say the data-model check was not needed

#### Scenario: Agent not installed
- **WHEN** `data-model-reviewer.md` is in neither `~/.claude/agents/` nor the project's `.claude/agents/`
- **THEN** the report SHALL say the data-model check was not run, name `Install-Toolkit.ps1 -Agent data-model-reviewer.md`, and still print the other parts

### Requirement: The data-model part stays separate
Review SHALL keep the data-model findings in their own part and SHALL NOT merge them with the static findings or the behavioural verdicts into one status. It SHALL NOT post data-model findings to GitHub.

#### Scenario: Comment flag given
- **WHEN** the user passes `--comment` and the data-model check finds a breach
- **THEN** the breach SHALL appear only in the printed report
