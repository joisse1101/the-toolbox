# Spec Delta

## ADDED Requirements

### Requirement: Legacy pull request checklist line offered for removal
On a re-run, when the host's PR template (`.github/pull_request_template.md` on GitHub, `.gitlab/merge_request_templates/Default.md` on GitLab) holds a `jois-init:docs` block, the command SHALL show its removal as a diff and ask on its own yes/no question. A yes SHALL remove the lines from the begin marker to the end marker, and SHALL delete the file when only blank lines remain. A no SHALL leave the file as it is.

#### Scenario: Removal accepted
- **WHEN** `.github/pull_request_template.md` holds the old checklist block and other text, and the user answers yes
- **THEN** the block's lines SHALL be gone and every other line SHALL be unchanged

#### Scenario: File held only the block
- **WHEN** `.gitlab/merge_request_templates/Default.md` holds only the old checklist block on GitLab and the user answers yes
- **THEN** the file SHALL be deleted

#### Scenario: Removal declined
- **WHEN** the user answers no to the removal
- **THEN** the file SHALL be unchanged and the report SHALL show `PR line: kept (legacy)`

#### Scenario: No old block
- **WHEN** the host's PR template holds no `jois-init:docs` block, or does not exist
- **THEN** the command SHALL ask no PR template question and the report SHALL hold no `PR line` field

## MODIFIED Requirements

### Requirement: Each write asked on its own
The command SHALL ask about each write as its own yes/no question, in plain words, saying why the write is needed and what it changes. It SHALL NOT combine two writes in one question and SHALL NOT write after a no.

#### Scenario: Separate questions
- **WHEN** the command is about to add the checker and the publish workflow
- **THEN** it SHALL ask about them in two separate questions

#### Scenario: A no is respected
- **WHEN** the user answers no to adding the docs-check workflow
- **THEN** the command SHALL leave `.github/workflows/docs-check.yml` untouched and carry on with the next write

### Requirement: No silent overwrite
The command SHALL NOT overwrite an existing `CLAUDE.md` or workflow file that holds no `jois-init:docs` markers without first showing the diff and getting a yes.

#### Scenario: Existing workflow without markers
- **WHEN** `.github/workflows/wiki-publish.yml` exists with different content and no markers
- **THEN** the command SHALL show the diff and ask before changing the file

#### Scenario: Existing CLAUDE.md
- **WHEN** a root `CLAUDE.md` exists
- **THEN** the command SHALL offer the routing section as an addition, with its heading and bullets between markers and the starter table below them, and SHALL NOT rewrite the rest of the file

#### Scenario: Existing CLAUDE.md with its own routing table
- **WHEN** a root `CLAUDE.md` with no markers already holds a table with a row that links a page under a `wiki/` folder
- **THEN** the command SHALL offer only the heading and bullets between markers, SHALL NOT add a second table, and SHALL leave the existing table as it is

### Requirement: One-line report
The command SHALL end with a one-line report, in the style of `jois-init:opsx`, stating what was added, replaced, unchanged or skipped. The report SHALL start with the host. On GitHub it SHALL hold a `workflows` field. On GitLab it SHALL hold `publisher` and `pre-push hook` fields and no `workflows` field. On every host it SHALL end with a `docs standard` field for `wiki/Writing-The-Docs.md` and its two link appends.

#### Scenario: Report after a full setup
- **WHEN** the command finishes a setup in which the user agreed to every write
- **THEN** the last line SHALL list each part (checker, builder, workflows, `CLAUDE.md` routing, OpenSpec guidance, docs standard) as added, replaced, unchanged or skipped, and SHALL hold no `PR line` field

#### Scenario: Report on GitLab
- **WHEN** the command finishes on GitLab
- **THEN** the last line SHALL start with `host: gitlab` and hold `publisher` and `pre-push hook` fields and no `workflows` field

#### Scenario: Report on an unknown host
- **WHEN** the host is not known and the user agreed to the page
- **THEN** the last line SHALL start with `host: unknown` and show `docs standard: added`

### Requirement: Self-contained template package
The templates SHALL ship in one folder under `toolkit/skills/`, `jois-init-docs-templates`, that holds everything `/jois-init:docs` copies, the two guidance templates `/jois-init:opsx` writes, in its `opsx/` folder, and the read-only check in its `check/` folder, so that installing the toolkit by copy gives both commands and the check their templates without any other file from the repository.

#### Scenario: Project-scope install
- **WHEN** the installer runs with project scope for the command and for the template skill
- **THEN** the command SHALL find every template in that project's skills folder

#### Scenario: opsx templates in the package
- **WHEN** the template skill is installed
- **THEN** its `opsx/` folder SHALL hold the apply and the archive guidance templates of `/jois-init:opsx`

### Requirement: Host read from the origin remote
The command SHALL decide the host from the `origin` remote URL in its `https://`, `ssh://` and `git@host:path` forms. A host of `github.com` SHALL mean GitHub, and a host name containing `gitlab` SHALL mean GitLab. For any other host, or with no `origin`, it SHALL ask the user, naming what it found, and SHALL write only the host-neutral parts when no answer comes. It SHALL report the host before its first question about a write.

#### Scenario: GitHub remote
- **WHEN** `origin` is `git@github.com:example/app.git`
- **THEN** the command SHALL report the host as GitHub and ask no host question

#### Scenario: GitLab remote with a custom domain
- **WHEN** `origin` is `https://gitlab.example.com/team/app.git`
- **THEN** the command SHALL report the host as GitLab

#### Scenario: Unknown host
- **WHEN** `origin` is `https://git.example.com/team/app.git`
- **THEN** the command SHALL ask whether the project is on GitHub or GitLab, naming any `.github/workflows/`, `.gitlab/` or `.gitlab-ci.yml` it found

#### Scenario: No answer to the host question
- **WHEN** the host question gets no answer
- **THEN** the command SHALL write no workflow, publisher, hook or routing block, and SHALL say which parts it skipped

## REMOVED Requirements

### Requirement: Pull request checklist line
**Reason**: The line predates `/jois-git:write-pr`, which builds the PR body from its own template, and the wiki duty it reminds of is enforced by the OpenSpec docs rules and by `scripts/check_docs.py`.
**Migration**: A re-run of `/jois-init:docs` offers to remove an existing block (see "Legacy pull request checklist line offered for removal"); it can also be deleted by hand.
