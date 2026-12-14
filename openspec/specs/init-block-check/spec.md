# init-block-check Specification

## Purpose

Tells a caller, for one project folder and one `jois-init` command, whether the blocks that command manages still match the current templates, without writing anything or calling a model, so a dashboard can ask it for every known project.

## Requirements

### Requirement: Check script installed at a stable path
The toolkit SHALL ship the check as one script in the `check/` folder of the `jois-init-docs-templates` skill, so the installer puts it at `~/.claude/skills/jois-init-docs-templates/check/check_init.py` for a global install. The script SHALL need nothing but Python's standard library and `git`, and the docs SHALL name the path.

#### Scenario: Installed with the template skill
- **WHEN** the installer runs with global scope for the skill `jois-init-docs-templates`
- **THEN** `~/.claude/skills/jois-init-docs-templates/check/check_init.py` SHALL exist

#### Scenario: Not copied into projects
- **WHEN** `/jois-init:docs` sets a project up
- **THEN** it SHALL NOT copy anything from the skill's `check/` folder into the project

### Requirement: JSON report for one project and one command
The script SHALL take a project folder and a command, `opsx` or `docs`, and print one JSON object with the fields `command`, `status` and `blocks`. Each entry of `blocks` SHALL hold `file` (the path relative to the project, with `/` separators), `section` (the YAML list that holds the block, or `null`) and `state`. It SHALL exit with code 0 whenever it printed a report.

#### Scenario: Report for opsx
- **WHEN** the script runs with a project folder and `opsx`
- **THEN** it SHALL print JSON whose `command` is `opsx` and whose `blocks` list one entry each for `operations.apply.guidance` and `operations.archive.guidance` of `openspec/config.yaml`

#### Scenario: Section of a whole-file block
- **WHEN** the report lists `scripts/check_docs.py`
- **THEN** that entry's `section` SHALL be `null`

#### Scenario: Bad arguments
- **WHEN** the script gets a command other than `opsx` or `docs`, or a folder that does not exist
- **THEN** it SHALL print an error to standard error, print no report and exit with a non-zero code

### Requirement: Read-only
The script SHALL NOT write, create, move or delete any file, inside or outside the project, and SHALL NOT call a model or a network service. The only commands it runs SHALL be read-only `git` queries.

#### Scenario: Project unchanged after a check
- **WHEN** the script checks a mock project for `opsx` and for `docs`
- **THEN** every file and folder of the project SHALL have the same content and the same list of entries as before

### Requirement: Project status
The `status` field SHALL be `not-applicable` when the project lacks what the command needs (`openspec/` for `opsx`, `wiki/` for `docs`), with an empty `blocks` list. Otherwise it SHALL be `not-set-up` when no file it checks holds a begin marker of the command, `outdated` when any block is `stale` or `missing`, and `up-to-date` when every block is `current`.

#### Scenario: Not applicable
- **WHEN** the script runs for `docs` on a project with no `wiki/` folder
- **THEN** `status` SHALL be `not-applicable` and `blocks` SHALL be empty

#### Scenario: Not set up
- **WHEN** the script runs for `opsx` on a project with an `openspec/config.yaml` that holds no `jois-init:opsx` markers
- **THEN** `status` SHALL be `not-set-up`

#### Scenario: Outdated
- **WHEN** one opsx block matches its template and the other differs
- **THEN** `status` SHALL be `outdated`

#### Scenario: Up to date
- **WHEN** a project was set up from the current templates and not edited between the markers
- **THEN** `status` SHALL be `up-to-date` for that command

### Requirement: Block states
A block SHALL be `current` when the lines between its begin and end marker lines equal its template's, `stale` when they differ, and `missing` when the expected block is not found. A marker line SHALL be a whole line that starts, after any indent, with the file's comment opener and the marker text, as `/jois-init:docs` defines it.

#### Scenario: Edited block is stale
- **WHEN** one word between a block's markers differs from its template
- **THEN** that block's `state` SHALL be `stale`

#### Scenario: Template block absent from a shared file
- **WHEN** a template has a block for `wiki/Writing-The-Docs.md` and that file exists without its markers, or does not exist
- **THEN** that block's `state` SHALL be `missing`

#### Scenario: Marker text inside a line
- **WHEN** a script holds a string that names `jois-init:docs begin` in the middle of a line
- **THEN** the check SHALL NOT treat that line as a marker

### Requirement: Comparison ignores line endings and shared indent
Blocks SHALL be compared as exact text, except that line endings and the indent common to every non-blank line of the block SHALL be ignored, because the init commands indent a block to match its file and keep the file's line ending.

#### Scenario: CRLF copy
- **WHEN** a project's block has CRLF line endings and the template has LF, with the same text
- **THEN** the block SHALL be `current`

#### Scenario: Different indent
- **WHEN** an opsx block in a project is indented by eight spaces and its template by six, with the same text
- **THEN** the block SHALL be `current`

#### Scenario: Changed inner indent
- **WHEN** one line inside a block is indented differently relative to the other lines than in the template
- **THEN** the block SHALL be `stale`

### Requirement: Blocks that share a marker told apart by their list
In `openspec/config.yaml`, a block SHALL be matched to its template by the YAML list that holds it (`rules.proposal`, `rules.tasks`, `operations.apply.guidance`, `operations.archive.guidance`), never by the marker text alone, and its `section` SHALL name that list. A `jois-init:opsx` block and a `jois-init:docs` block in the same list SHALL each be checked only for their own command.

#### Scenario: Both commands in one list
- **WHEN** `operations.apply.guidance` holds a current `jois-init:opsx` block followed by a stale `jois-init:docs` block
- **THEN** the opsx report SHALL show that list's block as `current` and the docs report SHALL show it as `stale`

#### Scenario: Block in the wrong list
- **WHEN** the docs proposal-rules block sits in `rules.tasks` and `rules.proposal` holds no docs block
- **THEN** the `rules.proposal` entry SHALL be `missing`

### Requirement: Docs blocks follow the host
For `docs`, the expected blocks SHALL depend on the host read from the `origin` remote with the rules `/jois-init:docs` uses: the GitHub files on GitHub, the GitLab files on GitLab, and only the host-neutral blocks when the host is not known. The `pre-push` hook SHALL be looked for in the folder `git rev-parse --git-path hooks` names. The check SHALL never ask a question.

#### Scenario: GitHub project
- **WHEN** `origin` is `git@github.com:example/app.git`
- **THEN** the docs report SHALL check `claude-md-routing.md` against `CLAUDE.md` and SHALL NOT expect `scripts/publish_wiki.py`

#### Scenario: GitLab project
- **WHEN** `origin` is `https://gitlab.example.com/team/app.git`
- **THEN** the docs report SHALL check the routing block against `claude-md-routing-gitlab.md` and SHALL NOT expect `.github/workflows/docs-check.yml`

#### Scenario: Unknown host
- **WHEN** the project has no `origin`
- **THEN** the docs report SHALL hold no workflow, publisher, hook or routing entry

### Requirement: Whole-file templates count only when present
A template that is copied as a whole file (a script, a test, a workflow or the hook) SHALL be left out of the report when its file does not exist in the project, because `/jois-init:docs` lets the user decline single parts and records nothing. Such a file that exists without its markers SHALL be `stale`. The OpenSpec blocks, the routing block and the docs standard page SHALL always be expected when their command applies, the OpenSpec blocks only when `openspec/config.yaml` exists.

#### Scenario: Declined workflow
- **WHEN** a GitHub project has every docs block current and no `.github/workflows/wiki-publish.yml`
- **THEN** the docs report SHALL NOT list `wiki-publish.yml` and `status` SHALL be `up-to-date`

#### Scenario: Script without markers
- **WHEN** `scripts/check_docs.py` exists and holds no `jois-init:docs` markers
- **THEN** its entry SHALL be `stale`

#### Scenario: No OpenSpec in a docs project
- **WHEN** a project has `wiki/` and no `openspec/config.yaml`
- **THEN** the docs report SHALL hold no `openspec/config.yaml` entry

### Requirement: Repo-owned text outside the markers ignored
Text outside the markers SHALL NOT change the result. A routing table that sits inside the routing block, as on the old layout, SHALL make that block `stale`.

#### Scenario: Rows added below the routing block
- **WHEN** rows are added to the routing table below the docs block's end marker in `CLAUDE.md`
- **THEN** the routing block SHALL stay `current`

#### Scenario: Old layout with the table inside
- **WHEN** the routing table sits between the docs block's markers in `CLAUDE.md`
- **THEN** the routing block SHALL be `stale` and `status` SHALL be `outdated`

#### Scenario: Legacy PR checklist block
- **WHEN** `.github/pull_request_template.md` still holds the old `jois-init:docs` checklist block
- **THEN** the docs report SHALL NOT list that file
