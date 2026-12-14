# Spec Delta

## ADDED Requirements

### Requirement: OpenSpec guidance read from template files
`/jois-init:opsx` SHALL read its two guidance blocks from the `opsx/` folder of the `jois-init-docs-templates` skill, in the project's `.claude/skills/` first and else in `~/.claude/skills/`, and SHALL NOT hold their text in `opsx.md`. Each template SHALL carry its own markers. When neither folder holds them, the command SHALL say so, name `Install-Toolkit.ps1` and write no guidance.

#### Scenario: Templates found globally
- **WHEN** the project has no `.claude/skills/jois-init-docs-templates/` and `~/.claude/skills/jois-init-docs-templates/opsx/` holds both templates
- **THEN** the command SHALL merge the blocks from those templates into `openspec/config.yaml`

#### Scenario: Templates missing
- **WHEN** neither skills folder holds the opsx templates
- **THEN** the command SHALL name `Install-Toolkit.ps1` and SHALL NOT change `openspec/config.yaml`

#### Scenario: Same text as before the move
- **WHEN** the command runs on a project whose opsx blocks were written by the previous version and not edited
- **THEN** it SHALL report the guidance as `unchanged`

#### Scenario: One source for the text
- **WHEN** the toolkit's checks run
- **THEN** no fenced block in `opsx.md` SHALL hold a `jois-init:opsx begin` marker line
