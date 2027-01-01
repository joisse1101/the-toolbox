# toolkit-coding-standards Specification

## Purpose

Defines how the toolkit's coding standards are layered so that Claude loads only the guidance that matches the work: a small core floor scoped to source code, structural boundaries, per-technology rules scoped to file types, and an on-demand review checklist.

## Requirements

### Requirement: Layered standards
The toolkit SHALL provide its coding standards as separate files, not one document: a jois-code-core-principles rule, a jois-code-architecture-boundaries rule, a jois-code-quality rule, and one rule per technology (TypeScript/React, Java, Python, configuration files, scripts). The toolkit SHALL NOT ship a coding-standards skill; standards are rules that load while code is written. No file SHALL duplicate another's guidance; a rule SHALL link to the layer that owns a topic instead of restating it.

#### Scenario: Each layer exists as its own file
- **WHEN** a reader lists `toolkit/rules/`
- **THEN** they SHALL find jois-code-core-principles, jois-code-architecture-boundaries, jois-code-quality, jois-code-typescript-react, jois-code-java, jois-code-python, jois-code-config-files and jois-code-scripts rules, each as a separate file, and `toolkit/skills/` SHALL NOT contain `jois-code-standards`

#### Scenario: Topic has one owner
- **WHEN** a principle such as fail-fast error handling is covered by the core rule
- **THEN** language rules and the jois-code-quality rule SHALL add only their own mechanics for it and SHALL NOT restate the principle

### Requirement: Rules are separated from style
A guideline SHALL be written as a rule ("must" or "never") only if breaking it causes a defect, a security hole, structural damage or code a person cannot readily read. A guideline that only affects consistency or taste is style and SHALL be written as a preference ("prefer"). Readability is a rule, not style, but only for the concrete smells the jois-code-quality rule lists (cryptic names, nested ternaries, dense one-liners that need decoding, functions doing several jobs, comments that restate the code); general judgments such as "feels dense" remain preferences. The jois-code-core-principles and jois-code-architecture-boundaries rules SHALL contain rules only. The jois-code-quality rule and the technology rules MAY carry style, but only in a final "Prefer" section kept separate from their rules. Style that a linter or formatter enforces SHALL NOT appear in any file.

#### Scenario: Core files hold no style
- **WHEN** jois-code-core-principles or jois-code-architecture-boundaries is read
- **THEN** every line SHALL be a rule, and no line SHALL be a naming, formatting or layout preference

#### Scenario: Technology style is segregated
- **WHEN** the jois-code-quality rule or a technology rule contains preferences
- **THEN** they SHALL appear under a "Prefer" heading after all rules

#### Scenario: Readability smells are rules
- **WHEN** the jois-code-quality rule lists a concrete readability smell such as a nested ternary
- **THEN** it SHALL appear among the rules and not under "Prefer"

#### Scenario: Subjective readability stays a preference
- **WHEN** a readability judgment has no concrete check, such as "this feels dense"
- **THEN** it SHALL appear only under "Prefer"

### Requirement: Core principles content
The jois-code-core-principles rule SHALL state, as terse actionable lines: KISS, DRY and YAGNI; code written to be read by a person first (descriptive names, one job per function, no clever constructs that need decoding); single responsibility and layer isolation (business logic does not know HTTP, database drivers or UI); pure logic kept apart from I/O so it can be tested directly; fail fast at boundaries, never swallow errors silently, and handle a failure at the layer that can act on it; idempotent operations and deterministic behavior without hidden global state, including tests that never touch real user state; configuration as data with no hardcoded environment values; additive, backward-compatible evolution of schemas and APIs; running the project's build and type-check before calling a change done; and logging philosophy, including that logs are structured (key/value or JSON) rather than free-form strings.

#### Scenario: Principles are present
- **WHEN** the jois-code-core-principles rule is read
- **THEN** each of the listed principles SHALL be findable by name

#### Scenario: Readability principle is always-on
- **WHEN** any source-code file is touched
- **THEN** the jois-code-core-principles rule, which is scoped to source-code types, SHALL already state that code is written to be read by a person first

### Requirement: Architecture boundaries content
The jois-code-architecture-boundaries rule SHALL state workspace boundaries between frontend, backend and shared code (a backend module does not import frontend code and the reverse); that a data or domain layer does not import web-framework code; that cross-boundary contracts, such as client types mirroring server JSON, live in shared or generated definitions (for example OpenAPI, a shared schema or generated types), that both sides change together, and that a payload shape is never changed on one side only; that a request path carries a correlation ID from the client through every backend hop, and that logs on that path include it; that authorization is enforced on the server and hiding a control in the UI is not security; and that configuration files are validated against a schema at startup with environment-specific values kept separate from code.

#### Scenario: Boundary rule stated
- **WHEN** the jois-code-architecture-boundaries rule is read
- **THEN** it SHALL forbid backend-to-frontend imports and the reverse, SHALL forbid framework imports in the data layer, SHALL require server-side authorization, and SHALL require schema validation of configuration at startup

#### Scenario: Contract sync stated
- **WHEN** the jois-code-architecture-boundaries rule is read
- **THEN** it SHALL name at least one mechanism that keeps a cross-language contract in sync and SHALL forbid changing a payload shape on one side only

#### Scenario: Correlation ID stated
- **WHEN** the jois-code-architecture-boundaries rule is read
- **THEN** it SHALL require a correlation ID to travel with a request from the client through each backend hop and appear in the logs on that path

### Requirement: Commits are one concern
The jois-git-commit-hygiene rule SHALL require that each commit contain exactly one logical concern, and SHALL define a concern by what the change does, not by file count. A set of deletions, a rename or move, a regenerated or binary asset, a dependency lockfile, and a mechanical format-only change SHALL each count as one concern however many files they touch, and SHALL NOT share a commit with a behavior change. A hand-written change SHALL be split before it is presented when it exceeds about 200 changed lines or about 5 files, or when it spans more than one layer of the repository. Tests, spec changes and documentation that describe a change SHALL ship in that change's commit, not in a later catch-all commit.

#### Scenario: Bulk cleanup is one commit
- **WHEN** Claude removes 40 unused files in one cleanup
- **THEN** the rule SHALL permit them in a single commit that contains nothing else

#### Scenario: Cleanup is not bundled with code
- **WHEN** a working tree holds both a 40-file deletion and a bug fix
- **THEN** the rule SHALL require two commits

#### Scenario: Large hand-written change is split
- **WHEN** the staged hand-written change is over 200 lines, or touches more than one layer such as installer, validator and docs
- **THEN** the rule SHALL require Claude to split it into separate commits before proposing any of them

#### Scenario: Docs ride with their change
- **WHEN** a feature commit changes behavior that a wiki page or spec describes
- **THEN** the update to that page or spec SHALL be in the same commit as the feature

### Requirement: Core floor is code-scoped
The jois-code-core-principles, jois-code-architecture-boundaries and jois-code-quality rules SHALL declare `paths:` frontmatter limited to source-code file types: `py`, `java`, `ts`, `tsx`, `js`, `jsx`, `ps1`, `sh`, `bat`, `html`, `css`, `scss`, `vue`, `svelte`, `go`, `rs`, `cs`, `kt`, `rb`, `php`, `c`, `h`, `cpp`, `swift` and `sql`. They load when code of those types is touched and not in sessions that never touch code, such as ticket or workflow work. All three rules SHALL declare exactly the same set of file types, so they load together. No size limit SHALL apply to them: a rule is written in clear prose, not compressed to fit a byte count.

#### Scenario: Core rules present
- **WHEN** the docs check runs
- **THEN** it SHALL fail if any of the three rules is missing

#### Scenario: Core rules are code-scoped
- **WHEN** the docs check runs
- **THEN** it SHALL fail if any of the three rules has no `paths:` frontmatter or a glob for a non-source-code file type such as `json`, `yaml` or `md`

#### Scenario: Size is not checked
- **WHEN** a rule file is large
- **THEN** the docs check SHALL NOT fail because of its size

#### Scenario: Web and other languages are covered
- **WHEN** a session touches an `.html`, `.css`, `.go` or `.sql` file
- **THEN** the three core rules SHALL be loaded, because those file types are in their scope

#### Scenario: The three rules share one scope
- **WHEN** one of the three rules lists a file type the others do not, or omits one they list
- **THEN** the docs check SHALL fail and name the rule and the file type

### Requirement: Commits are made without asking on a feature branch
Claude SHALL commit a finished concern without asking for a confirmation word once the checks pass, staged by explicit path, and SHALL print the short hash and the message. On `main`, `master`, a detached HEAD or an unreadable branch name it SHALL first create a `<type>/<kebab-subject>` branch. The rule's other limits SHALL apply.

#### Scenario: Finished concern on a feature branch
- **WHEN** Claude finishes a concern on branch `feat/x` and the checks pass
- **THEN** it SHALL stage the concern by explicit path, commit it without asking, and print the short hash and the message

#### Scenario: Commit on main
- **WHEN** Claude is about to commit while the branch is `main`
- **THEN** it SHALL create a feature branch named after the work, such as `fix/login-timeout`, and commit there, and SHALL NOT commit on `main`

#### Scenario: Branch name taken
- **WHEN** the branch name Claude chose already exists
- **THEN** it SHALL add a number to the name, such as `fix/login-timeout-2`, and SHALL NOT switch to the existing branch

#### Scenario: Red build still blocks the commit
- **WHEN** the project's build, type-check or tests fail and the concern is neither the fix nor the work-in-progress commit of a blocked change
- **THEN** Claude SHALL NOT commit, and SHALL report the failure

#### Scenario: A direct request
- **WHEN** the user says "commit this"
- **THEN** Claude SHALL stage the named paths, commit them once the checks pass and print the short hash and message, without naming a confirmation word

#### Scenario: No other limit is loosened
- **WHEN** Claude commits without asking
- **THEN** it SHALL still keep one concern per commit, never use `git add .`, `git add -A` or `git commit -a`, and write a `type(scope): subject` message

#### Scenario: Blocked change keeps its work
- **WHEN** `/jois-code:run-changes` finds a change blocked with uncommitted edits and failing checks
- **THEN** it SHALL commit them on `feat/<name>` with a subject that starts with `wip`, and SHALL NOT push

### Requirement: Commits never rewrite pushed history
Claude SHALL NOT amend, rebase, reset or otherwise rewrite a commit that a remote branch already holds, because undoing it would need a force-push. A commit that no remote branch holds MAY be rewritten. The rule SHALL say that `/jois-git:update-pr` MAY rebase the branch of its own PR locally, and that the push of it still needs the user's confirmation word.

#### Scenario: Amend a local commit
- **WHEN** the last commit is on no remote branch and Claude wants to correct its message
- **THEN** Claude MAY amend it

#### Scenario: Amend a pushed commit
- **WHEN** `git branch -r --contains <commit>` lists a branch
- **THEN** Claude SHALL NOT amend or rebase that commit, and SHALL make a new commit instead

#### Scenario: Update-pr rebases an open PR
- **WHEN** `/jois-git:update-pr` finds that the default branch moved
- **THEN** it MAY rebase the PR's branch locally, and SHALL push it only after the word

### Requirement: Opsx commands commit through the commit rule
The `opsx:apply` and `opsx:archive` commands SHALL define "ready to commit" as one concern being complete under the jois-git-commit-hygiene rule. `opsx:apply` SHALL commit after each concern rather than after the whole task list, and SHALL split a stage that violates the rule before committing it. Both commands SHALL commit without a confirmation word, as the rule and the guidance that `/jois-init:opsx` writes say, and SHALL never push.

#### Scenario: Apply commits per concern
- **WHEN** apply finishes a task whose changes are one complete concern
- **THEN** it SHALL commit that concern before starting a task that belongs to another concern

#### Scenario: Oversized stage is split first
- **WHEN** apply is about to commit a stage that spans several concerns
- **THEN** it SHALL unstage and commit only the first concern, then commit the rest as following commits

#### Scenario: Manual archive commits
- **WHEN** the user runs `/opsx:archive add-login` on branch `feat/add-login`
- **THEN** archive SHALL commit the archived change in the same turn, without a confirmation word, and SHALL NOT push

#### Scenario: Run's archive commits
- **WHEN** `/jois-code:run` started `opsx:archive` on branch `feat/add-login`
- **THEN** archive SHALL commit the archived change in the same turn, without a confirmation word

### Requirement: Technology rules are scoped by file type
Each technology rule SHALL declare `paths:` frontmatter matching only its own file types, so it loads when files of that type are in play and not otherwise: TypeScript/React for `ts`, `tsx`, `js`, `jsx`, `css` and `html`; Java for `java`; Python for `py`; configuration for `yml`, `yaml`, `json` and `toml`; scripts for `ps1`, `sh` and `bat`. The code-scoped core rules are exempt from the one-rule-per-extension check, since they apply to every code type.

#### Scenario: TypeScript/React rules and preferences
- **WHEN** the TypeScript/React rule is read
- **THEN** it SHALL require calling the backend only through a single API client wrapper, and design tokens for colors, colocated component styles, single-source breakpoints and size-independent data in views SHALL appear only under its "Prefer" heading

#### Scenario: Patterns do not overlap
- **WHEN** the `paths:` globs of all technology rules are compared
- **THEN** no file extension SHALL appear in more than one technology rule

### Requirement: Commit hygiene rule loads in every session
The toolkit SHALL provide a `jois-git-commit-hygiene` rule at `toolkit/rules/jois-git-commit-hygiene.md` with no `paths:` frontmatter, so it loads in every session whatever file types are touched, and so it applies to commits that contain no source code (generated images, deletions, renames, documentation). The rule SHALL be worded to apply only when a commit is about to be made. It SHALL state that a check which cannot run because the project environment is missing is not a failing check: Claude sets the environment up as `jois-env-local-installs` says, runs the checks, and does not skip them or stop to ask. It is exempt from the requirement that core rules be code-scoped.

#### Scenario: Rule loads without touching code
- **WHEN** a session creates a binary asset or deletes files and then prepares a commit
- **THEN** the jois-git-commit-hygiene rule SHALL already be loaded, because it has no `paths:` restriction

#### Scenario: Rule is inert without a commit
- **WHEN** a session never prepares a commit, or runs outside a git repository
- **THEN** the rule SHALL require nothing of it

#### Scenario: Checks need a missing environment
- **WHEN** Claude is about to commit and the tests cannot run because the project has no `.venv`
- **THEN** it SHALL create the environment, run the tests and judge the commit on their result, and SHALL NOT refuse the commit or ask whether to install

#### Scenario: Docs check accepts the unscoped rule
- **WHEN** the docs check runs and `jois-git-commit-hygiene.md` has no `paths:` frontmatter
- **THEN** it SHALL NOT report the rule as a technology rule missing `paths:`

#### Scenario: Docs check rejects a scoped commit rule
- **WHEN** the docs check runs and `jois-git-commit-hygiene.md` has `paths:` frontmatter
- **THEN** it SHALL fail and name the file, because the rule must load in every session

### Requirement: Test mock data rule loads in every session
The toolkit SHALL provide a `jois-test-mock-data` rule at `toolkit/rules/jois-test-mock-data.md` with `metadata.version` and `metadata.last_updated` frontmatter and no `paths:` frontmatter, so it loads in every session and applies to verification steps that touch no code file (a `git push`, a deploy, a request to the user for data). It is exempt from the requirement that core rules be code-scoped. The rule SHALL require that testing and verification of a change use mock or fixture data and mock or stubbed systems by default. It SHALL forbid pushing, publishing, sending, deploying or writing to a real external system, and using real user data, credentials or state, to test or verify a change. It SHALL require that, when test data is needed, Claude first reuse existing fixtures and sample data and derive the data's shape from schemas, types, models and existing tests, then create mock data from that shape and test on it. It SHALL require that mock repos and mock data Claude creates live under the project's `.scratch/` folder as set out in `jois-env-stay-in-repo`, and that verification runs through the project's own `.venv` or `node_modules`, creating the `.venv` as `jois-env-local-installs` says and without asking. It SHALL require that, only when the codebase does not give enough to build mock data, Claude asks the user for mock data or for the data's shape (schema or fields), and SHALL forbid asking the user for real data. It SHALL allow real data or a real system only when the user explicitly asks for it in the current request, and SHALL state that an earlier approval does not carry over. The rule SHALL extend, and not restate, the principle in `jois-code-core-principles` that tests never touch real user state, and SHALL NOT restate the location rules of `jois-env-stay-in-repo`.

#### Scenario: Verification defaults to mock data
- **WHEN** Claude needs to verify a change that reads or writes data
- **THEN** it SHALL use existing fixtures or mock data built from the codebase's schemas, types, models and tests, and SHALL NOT use real data

#### Scenario: Mock data is created inside the project
- **WHEN** Claude has to create mock repos or mock data
- **THEN** it SHALL create them under `.scratch/` in the project and SHALL NOT create them outside the project

#### Scenario: Verification needs a missing venv
- **WHEN** verification needs Python tooling and the project has no `.venv`
- **THEN** Claude SHALL create the `.venv` and run the verification through it, without asking the user

#### Scenario: No real external effect to verify
- **WHEN** Claude wants to see how a push, publish, send or deploy behaves
- **THEN** it SHALL use a mock or stub of that system and SHALL NOT perform the real action

#### Scenario: Codebase is not enough
- **WHEN** the codebase does not give enough to build mock data
- **THEN** Claude SHALL ask the user for mock data or for the shape of the data, and SHALL NOT ask for real data

#### Scenario: Explicit request allows real data
- **WHEN** the user explicitly asks in the current request to use real data or a real system
- **THEN** the rule SHALL allow it for that request only, and an approval given in an earlier request SHALL NOT carry over

#### Scenario: Rule loads without touching code
- **WHEN** a session never reads or creates a source-code file and then verifies a change
- **THEN** the rule SHALL already be loaded, because it has no `paths:` restriction

#### Scenario: Docs check accepts the unscoped rule
- **WHEN** the docs check runs and `jois-test-mock-data.md` has no `paths:` frontmatter
- **THEN** it SHALL NOT report the rule as a technology rule missing `paths:`

#### Scenario: Docs check rejects a scoped rule
- **WHEN** the docs check runs and `jois-test-mock-data.md` has `paths:` frontmatter
- **THEN** it SHALL fail and name the file, because the rule must load in every session

#### Scenario: Installer delivers the rule
- **WHEN** the installer copies the toolkit's rules
- **THEN** `jois-test-mock-data.md` SHALL be installed alongside the other rules without any installer change

### Requirement: Configuration rule covers dependency hygiene
The configuration rule SHALL require that lockfiles are committed and regenerated with the tool, never hand-edited; that shared packages use no wildcard or floating dependency versions; and that dependencies between packages in the same workspace are declared through the workspace mechanism and not by copying code or by relative path. The rule's `paths:` frontmatter SHALL remain limited to `yml`, `yaml`, `json` and `toml`.

#### Scenario: Dependency lines present
- **WHEN** the configuration rule is read
- **THEN** it SHALL state that lockfiles are committed, that shared packages avoid wildcard or floating versions, and that workspace dependencies use the workspace mechanism

#### Scenario: Scope unchanged
- **WHEN** the `paths:` globs of all technology rules are compared
- **THEN** the configuration rule SHALL still match only `yml`, `yaml`, `json` and `toml`, and no extension SHALL appear in more than one technology rule

### Requirement: Code quality rule
The toolkit SHALL provide a `jois-code-quality` rule, scoped as the other code-scoped rules, that states the standards `jois-code-core-principles` does not: no dead or commented-out code; no more than about two levels of nesting (early returns or an extracted function); named constants for unexplained literals; no nested ternaries; no dense one-liner that needs decoding; comments that explain why, not what; and testing structure (one behavior per test, arrange-act-assert, names that say what happens and when, testing through the public interface, one test file per module following the project's convention, and a bug fix shipped with a test that fails without it). It SHALL link to jois-code-core-principles for DRY, YAGNI, error handling, descriptive names and one job per function instead of restating them. Its consistency-only guidance (matching surrounding code, naming conventions for values, functions and booleans, documenting public APIs by contract) SHALL appear only under a final "Prefer" heading. It SHALL NOT reference any rule, skill or file that is not in the toolkit and SHALL NOT carry technology-specific content owned by the technology rules.

#### Scenario: Rule loads while coding
- **WHEN** a session touches a source-code file
- **THEN** the jois-code-quality rule SHALL be loaded without the user asking for it

#### Scenario: No duplicate guidance
- **WHEN** the rule is read
- **THEN** it SHALL NOT restate DRY, YAGNI, swallowed-error handling or the read-by-a-person-first principle, and SHALL link to jois-code-core-principles for them

#### Scenario: No dangling references
- **WHEN** the rule's references to other rules and files are checked
- **THEN** every one SHALL resolve to an item in `toolkit/`

#### Scenario: Style is last
- **WHEN** the rule contains consistency-only guidance such as naming conventions
- **THEN** it SHALL appear under "Prefer" after all rules

### Requirement: Local installs rule loads in every session
The toolkit SHALL provide a `jois-env-local-installs` rule at `toolkit/rules/jois-env-local-installs.md` with `metadata.version` and `metadata.last_updated` frontmatter and no `paths:` frontmatter, so it loads in every session and applies to installs that touch no code file (a `pip install`, an `npm install -g`, a system package manager call). It is exempt from the requirement that core rules be code-scoped. The rule SHALL require that, before installing any package, tool or module, Claude checks where it would land, and that an install proceeds only when it lands inside the project folder (for example `npm ci`, `npm install`, or `pip` run through a project `.venv`). It SHALL forbid installing into a global, user-level or system location, such as `pip install` against the system or user Python, `npm install -g`, and system package managers. It SHALL require that, when an install would land outside the project, Claude makes it local first. For Python this means: look for a `.venv` in the project or in the folder that holds the project's `requirements.txt`; create one with `python -m venv .venv` when none exists; install the requirements file inside it, or the named package inside it when there is no requirements file; and run `pip`, `pytest` and other Python tools through the `.venv`'s interpreter, never the system Python. It SHALL state that a missing `.venv`, or a missing project-local environment of another ecosystem, is never a reason to stop or to ask the user: Claude creates it and carries on, also when it needs the environment only to run tests or checks. It SHALL require that each git worktree use its own `.venv` and not reuse one that lies outside the worktree. It SHALL require that, only when a tool has no project-local way to install, Claude stops and asks the user before installing. It SHALL allow one-off runs that install nothing on the machine, such as `npx`. The rule SHALL NOT restate Python rules that belong to `jois-code-python`.

#### Scenario: Python package needed and no venv exists
- **WHEN** Claude needs `pytest` to run tests and the project has no `.venv`
- **THEN** it SHALL create `.venv` with `python -m venv .venv`, install the requirements file (or `pytest` when there is none) inside it, and run `pytest` through the `.venv`'s interpreter, and SHALL NOT run `pip install` against the system Python

#### Scenario: Missing venv is not a question
- **WHEN** Claude finds no `.venv` and needs one
- **THEN** it SHALL create it without asking the user whether it may

#### Scenario: Venv already exists
- **WHEN** Claude needs a Python package and the project has a `.venv`
- **THEN** it SHALL install the package through the `.venv`'s interpreter and SHALL NOT create a second environment

#### Scenario: Project-local install of another ecosystem
- **WHEN** Claude runs `npm ci` or `npm install` in a project folder
- **THEN** the rule SHALL allow it, because the packages land in the project's `node_modules`

#### Scenario: Global install is refused
- **WHEN** Claude would run `npm install -g`, a global `pip install`, or a system package manager to get a tool
- **THEN** it SHALL NOT run it, SHALL install the tool locally instead if the ecosystem allows it, and SHALL stop and ask the user if it does not

#### Scenario: Worktree gets its own environment
- **WHEN** Claude works in a git worktree that has no `.venv` while the main checkout has one
- **THEN** it SHALL create a `.venv` in the worktree and SHALL NOT use the main checkout's environment

#### Scenario: One-off run installs nothing
- **WHEN** Claude runs a tool through `npx` that installs nothing on the machine
- **THEN** the rule SHALL allow it

#### Scenario: Rule loads without touching code
- **WHEN** a session never reads or creates a source-code file and then runs `pip` or `pytest`
- **THEN** the rule SHALL already be loaded, because it has no `paths:` restriction

#### Scenario: Docs check accepts the unscoped rule
- **WHEN** the docs check runs and `jois-env-local-installs.md` has no `paths:` frontmatter
- **THEN** it SHALL NOT report the rule as a technology rule missing `paths:`

#### Scenario: Docs check rejects a scoped rule
- **WHEN** the docs check runs and `jois-env-local-installs.md` has `paths:` frontmatter
- **THEN** it SHALL fail and name the file, because the rule must load in every session

#### Scenario: Installer delivers the rule
- **WHEN** the installer copies the toolkit's rules
- **THEN** `jois-env-local-installs.md` SHALL be installed alongside the other rules without any installer change

### Requirement: Stay-in-repo rule loads in every session
The toolkit SHALL provide a `jois-env-stay-in-repo` rule at `toolkit/rules/jois-env-stay-in-repo.md` with `metadata.version` and `metadata.last_updated` frontmatter and no `paths:` frontmatter, so it loads in every session. It is exempt from the requirement that core rules be code-scoped. The rule SHALL require that every file Claude creates for its own work, such as mock repos, mock data, scratch files and agent progress notes, lives under a single `.scratch/` folder at the project root, that `.scratch/` is git-ignored, and that Claude removes what it created there when the work is done. It SHALL forbid creating such files in the system temp folder, the user's home folder or any folder outside the project, and SHALL state that it takes precedence over a default scratchpad location suggested by the harness. It SHALL forbid Claude from reading or writing outside the project, and from reading subagent transcripts. It SHALL require that, when Claude dispatches a subagent that can write files, Claude tells it to append a short line to `.scratch/agents/<agent>.log` after each step, and that Claude follows the agent through that file or its final report only. It SHALL tell Claude to point tools whose default temp folder lies outside the project (such as `pytest --basetemp` or a `TMPDIR` variable) at `.scratch/`. Each git worktree SHALL use its own `.scratch/`.

#### Scenario: Mock repo needed
- **WHEN** Claude needs a mock repo to verify a change
- **THEN** it SHALL create it under `.scratch/` in the project, and SHALL NOT create it in the system temp folder or elsewhere outside the project

#### Scenario: Harness suggests a temp scratchpad
- **WHEN** the harness names a scratchpad folder outside the project
- **THEN** the rule SHALL take precedence and Claude SHALL use `.scratch/` instead

#### Scenario: Subagent dispatched
- **WHEN** Claude dispatches a subagent that can write files
- **THEN** it SHALL tell the agent to append a line to `.scratch/agents/<agent>.log` after each step, and SHALL read that file instead of the transcript

#### Scenario: Read-only subagent
- **WHEN** the subagent cannot write files
- **THEN** Claude SHALL wait for its final report and SHALL NOT try to read its transcript

#### Scenario: Tool defaults to a temp folder outside the project
- **WHEN** a test tool would create temporary files in a folder outside the project
- **THEN** Claude SHALL point it at `.scratch/` where the tool allows it

#### Scenario: Cleanup
- **WHEN** Claude finishes the work that needed files in `.scratch/`
- **THEN** it SHALL remove the files it created there

#### Scenario: Docs check accepts the unscoped rule
- **WHEN** the docs check runs and `jois-env-stay-in-repo.md` has no `paths:` frontmatter
- **THEN** it SHALL NOT report the rule as a technology rule missing `paths:`

#### Scenario: Docs check rejects a scoped rule
- **WHEN** the docs check runs and `jois-env-stay-in-repo.md` has `paths:` frontmatter
- **THEN** it SHALL fail and name the file, because the rule must load in every session

#### Scenario: Installer delivers the rule
- **WHEN** the installer copies the toolkit's rules
- **THEN** `jois-env-stay-in-repo.md` SHALL be installed alongside the other rules without any installer change

### Requirement: A push needs the word except an unchanged update by land
The `jois-git-commit-hygiene` rule SHALL keep requiring the user's confirmation word for every push, in every flow, with one exception: `/jois-git:land` MAY push without the word only when its check shows the request's own changes unchanged and the push is not a force-push. The rule SHALL name only that command and SHALL NOT restate the command's other conditions.

#### Scenario: Unchanged restack pushed
- **WHEN** `/jois-git:land` has merged the default branch into a request's branch and the request's own changes are unchanged
- **THEN** it MAY push with a plain `git push` without a confirmation word

#### Scenario: Changed restack still needs the word
- **WHEN** the check shows that the request's own changes differ
- **THEN** the push SHALL wait for the user's confirmation word

#### Scenario: No other push shares the exception
- **WHEN** any other command, or a direct request, is about to push
- **THEN** Claude SHALL name a confirmation word and end its turn before pushing

### Requirement: Commits are staged by explicit path
The jois-git-commit-hygiene rule SHALL require staging files by explicit path, SHALL forbid `git add .`, `git add -A` and `git commit -a`, and SHALL require reviewing `git status` and the staged diff before a commit. It SHALL require a non-interactive method to stage part of a file that mixes concerns.

#### Scenario: Blind staging forbidden
- **WHEN** Claude stages files for a commit
- **THEN** it SHALL name each path and SHALL NOT use `git add .`, `git add -A` or `git commit -a`

### Requirement: Commits wait for passing checks
The jois-git-commit-hygiene rule SHALL forbid committing while the project's build, type-check or tests fail, unless the commit is the fix. The one other exception SHALL be the work-in-progress commit that `/jois-code:run-changes` makes for a blocked change, or `/jois-code:run-slices` for a blocked slice, on that change's or slice's own branch.

#### Scenario: Red build blocks a commit
- **WHEN** the project's build or tests fail
- **THEN** Claude SHALL NOT propose or make a commit until they pass, unless the commit is the fix itself or the work-in-progress commit of a blocked change in `/jois-code:run-changes` or of a blocked slice in `/jois-code:run-slices`

#### Scenario: Blocked change keeps its work
- **WHEN** `/jois-code:run-changes` finds a change blocked with uncommitted edits and failing checks
- **THEN** it SHALL commit them on `feat/<name>` with a subject that starts with `wip`, and SHALL NOT push

#### Scenario: Blocked slice keeps its work
- **WHEN** `/jois-code:run-slices` finds a slice blocked with uncommitted edits and failing checks
- **THEN** it SHALL commit them on `feat/<slice>` with a subject that starts with `wip`, and SHALL NOT push

### Requirement: Commit messages have a set format
The jois-git-commit-hygiene rule SHALL require the message format `type(scope): subject`, with a lowercase imperative subject and no trailing period, and a `type` of `feat`, `fix`, `refactor`, `perf`, `style`, `docs`, `test`, `build`, `ci`, `chore` or `revert`.

#### Scenario: Message format
- **WHEN** Claude writes a commit message for a CSS-only tweak to the widget
- **THEN** the subject SHALL read like `style(widget): trim sparkline segment`, lowercase, imperative and without a trailing period

### Requirement: The push exception covers a resolved docs conflict
The `jois-git-commit-hygiene` rule SHALL let `/jois-git:land` push without the word also when it resolved a conflict in docs pages only and the request's own changes in every other file are unchanged. The rule SHALL say that a conflict in any other file needs the word.

#### Scenario: Docs conflict resolved
- **WHEN** `/jois-git:land` resolved a conflict in a wiki page and nothing else of the request changed
- **THEN** it MAY push with a plain `git push` without a confirmation word

#### Scenario: Code conflict resolved
- **WHEN** a conflict touched a file that is not a docs page
- **THEN** the push SHALL wait for the user's confirmation word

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
