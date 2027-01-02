# toolkit-skills Specification

## Purpose

Keeps reusable AI-agent skills, slash commands and rules in one tool-neutral place in the repo and installs them by copy into a tool's skills, commands and rules folders, globally or per project, without silently overwriting a differing copy.

## Requirements

### Requirement: Tool-neutral skill source of truth
The repository SHALL keep every custom skill under `toolkit/skills/<name>/`, one folder per skill,
each containing a `SKILL.md` with `name` and `description` frontmatter. The layout SHALL NOT depend
on any one vendor's plugin or marketplace mechanism, and SHALL be usable by copying folders by hand.

#### Scenario: Skill folder is self-contained
- **WHEN** a person copies `toolkit/skills/<name>/` into a tool's skills folder by hand
- **THEN** the skill SHALL be complete without any other file from the repository

### Requirement: Slash commands source of truth
The repository SHALL keep every custom slash command under `toolkit/commands/`. Each entry directly
under it SHALL be either a single `.md` file or a folder of `.md` files used as a namespace, and is
the unit the installer acts on.

#### Scenario: Namespace folder is one unit
- **WHEN** `toolkit/commands/jois-git/` holds several command files
- **THEN** the installer SHALL treat `jois-git` as one command item and copy the whole folder

### Requirement: Rules source of truth
The repository SHALL keep every custom Claude Code rule under `toolkit/rules/`. Each entry directly
under it SHALL be a single `.md` file, optionally with `paths:` frontmatter limiting it to matching
files, and is the unit the installer acts on.

#### Scenario: Rule file is one unit
- **WHEN** `toolkit/rules/jois-code-java.md` exists
- **THEN** the installer SHALL treat `jois-code-java.md` as one rule item and copy that file

### Requirement: Documented manual path
`toolkit/README.md` SHALL document a quick start that installs everything, and a separate section
stating which folders each supported tool reads skills and commands from, so the installer is
optional.

#### Scenario: Install without the script
- **WHEN** a reader follows only the manual-install section of the README
- **THEN** they SHALL be able to place the skills and commands in the correct folders without running the installer

### Requirement: Install by copy into a global or project scope
The installer SHALL copy skills from `toolkit/skills/` into Claude Code's skills folder, commands
from `toolkit/commands/` into its commands folder, rules from `toolkit/rules/` into its rules
folder, and agents from `toolkit/agents/` into its agents folder: the user's `~/.claude/skills/`,
`~/.claude/commands/`, `~/.claude/rules/` and `~/.claude/agents/` for global scope, or
`<project>/.claude/skills/`, `<project>/.claude/commands/`, `<project>/.claude/rules/` and
`<project>/.claude/agents/` for project scope. It SHALL install only the named skill, command item,
rule and/or agent when given and everything otherwise. Destinations SHALL come from a data file, not
code, so adding a tool is adding an entry.

#### Scenario: Global install of everything
- **WHEN** the installer runs with global scope and no item name
- **THEN** every skill under `toolkit/skills/` SHALL exist in `~/.claude/skills/`, every command item under `toolkit/commands/` SHALL exist in `~/.claude/commands/`, every rule under `toolkit/rules/` SHALL exist in `~/.claude/rules/`, and every agent under `toolkit/agents/` SHALL exist in `~/.claude/agents/`

#### Scenario: Project install of named items
- **WHEN** the installer runs with project scope, a project path and a skill, command, rule and/or agent name
- **THEN** only those items SHALL be copied under `<project>/.claude/`

#### Scenario: Unknown name
- **WHEN** a skill, command, rule or agent name is given that is not in the toolkit
- **THEN** the installer SHALL fail with a message naming the available items and copy nothing

#### Scenario: No agents folder
- **WHEN** `toolkit/agents/` does not exist
- **THEN** the installer SHALL complete and install the other kinds without error

### Requirement: No silent overwrite of a differing item
If a destination skill, command item, rule or agent already exists and its contents differ from the
toolkit's, the installer SHALL NOT overwrite it unless explicitly told to, and SHALL report that it
differs. A `node_modules` folder inside a skill SHALL NOT count as part of the item when contents are compared.

#### Scenario: Drifted copy present
- **WHEN** the destination item differs from the toolkit's copy and no force option is given
- **THEN** that item SHALL be left unchanged and reported as differing

#### Scenario: Identical copy present
- **WHEN** the destination item is identical to the toolkit's
- **THEN** the installer SHALL report it as up to date and change nothing

#### Scenario: Installed packages do not make a skill differ
- **WHEN** a skill's folder at the destination holds a `node_modules` folder created by `npm ci` and its other files match the toolkit's
- **THEN** the installer SHALL report it as up to date

### Requirement: Status listing and safe uninstall
The installer SHALL be able to list each toolkit item's state at a destination (missing, up to date,
or differing), and SHALL be able to remove items, removing only items that exist in the toolkit and
never any other skill, command, rule or agent found in the destination.

#### Scenario: Uninstall leaves foreign items alone
- **WHEN** the destination contains a skill, command, rule or agent that is not in the toolkit and uninstall runs
- **THEN** that item SHALL remain untouched, including the agents already in `~/.claude/agents/` that the toolkit does not ship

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

### Requirement: PR commands detect the host first
Before any call to a hosting CLI, `jois-git:write-pr` and `jois-git:update-pr` SHALL read the URL of the
`origin` remote and pick the CLI from its host. A host of `github.com` SHALL use `gh`. A host that is a
GitLab server SHALL use `glab`: a host counts as GitLab when its name contains `gitlab`, or when
`glab auth status --hostname <host>` succeeds. Any other host, and a repository with no `origin`, SHALL
stop the command with a message that names the remote and SHALL change nothing.

#### Scenario: GitHub remote
- **WHEN** `origin` is `https://github.com/org/repo.git`
- **THEN** the command SHALL use `gh` for every hosting call and SHALL NOT call `glab`

#### Scenario: GitLab remote
- **WHEN** `origin` is `https://gitlab.example.com/group/repo.git`
- **THEN** the command SHALL use `glab` for every hosting call and SHALL NOT call `gh`

#### Scenario: Self-hosted GitLab without gitlab in its name
- **WHEN** `origin` is `https://code.example.com/group/repo.git` and `glab auth status --hostname code.example.com` succeeds
- **THEN** the command SHALL treat the host as GitLab

#### Scenario: Other host
- **WHEN** `origin` is `https://bitbucket.org/team/repo.git` and `glab` has no login for that host
- **THEN** the command SHALL stop, name the remote in its message and push and create nothing

### Requirement: The GitLab CLI is found but never installed
When the host is GitLab and `glab` is not on the search path, the command SHALL look for it in
`C:\Program Files\glab\glab.exe` on Windows before it reports `glab` as missing, and SHALL then call it by
that path. If it is not found there either, the command SHALL stop, say that `glab` is missing and SHALL
NOT install it.

#### Scenario: glab installed but not on the path
- **WHEN** `glab` is not on the search path and `C:\Program Files\glab\glab.exe` exists
- **THEN** the command SHALL use that file

#### Scenario: glab absent
- **WHEN** `glab` is neither on the search path nor in the install folder
- **THEN** the command SHALL stop, say that `glab` is missing, and install nothing

### Requirement: Each PR step has a GitLab equivalent
On a GitLab host the commands SHALL use these calls in place of the GitHub ones: `glab auth status` for
the login check; `glab repo view -F json` and its `default_branch` field for the default branch;
`glab mr list --source-branch <branch>` for an existing request; `glab mr create --target-branch <base>
--source-branch <branch> --title <title> --description-file <path> --yes` to create one;
`glab mr update <n> --target-branch <base>` to change the target; and `glab mr update <n>
--description-file <path>` to refresh the description. The commands SHALL NOT pass the description with
`--description`.

#### Scenario: Create on GitLab
- **WHEN** `write-pr` opens a request on a GitLab host
- **THEN** it SHALL run `glab mr create` with `--description-file` and `--yes` and SHALL NOT use `--description`

#### Scenario: Refresh on GitLab
- **WHEN** `update-pr` refreshes a request on a GitLab host
- **THEN** it SHALL run `glab mr update` with `--description-file`

### Requirement: GitLab output uses GitLab's words
On a GitLab host the commands SHALL call the item a "merge request" and number it `!<n>` in every reply
and in the final summary. On GitHub they SHALL keep "PR" and `#<n>`. Ticket ids in commit messages SHALL
be read the same way on both hosts.

#### Scenario: Summary on GitLab
- **WHEN** `write-pr` opened merge request 1 on a GitLab host
- **THEN** the final summary SHALL say "merge request" and `!1`

#### Scenario: Summary on GitHub
- **WHEN** `write-pr` opened PR 1 on GitHub
- **THEN** the final summary SHALL say "PR" and `#1`

### Requirement: A stacked base keeps its branch on GitLab
When `write-pr` creates a merge request that another merge request it opens is based on, it SHALL pass
`--remove-source-branch=false`. When it creates any other merge request it SHALL pass no
`--remove-source-branch` option. The final summary on GitLab SHALL warn that a project can delete the
source branch by default, and SHALL say to untick "Delete source branch" for a merge request that another
is based on and for any branch that will be reused.

#### Scenario: Base of a stack
- **WHEN** merge request 31 is created and 32 will be based on its branch
- **THEN** the command SHALL create 31 with `--remove-source-branch=false`

#### Scenario: Independent request
- **WHEN** a merge request is created that no other is based on
- **THEN** the command SHALL pass no `--remove-source-branch` option

#### Scenario: Warning in the summary
- **WHEN** the final summary is given for a GitLab host
- **THEN** it SHALL include the warning about "Delete source branch"

### Requirement: Write-PR command
The toolkit SHALL include a command `jois-git:write-pr`, the single file
`toolkit/commands/jois-git/write-pr.md`, that opens pull requests on GitHub or merge requests on GitLab
for the commits on the current branch. It SHALL NOT declare `disable-model-invocation: true`, so
`/jois-code:run` can start it with the Skill tool. It SHALL still push and open nothing before the user
types its confirmation word, whoever started it. The file SHALL carry the PR guidelines, the PR template
and the verification rules inside it and SHALL be complete when copied by hand. The toolkit SHALL NOT also
ship a `write-pr` skill. The command SHALL NOT use the default branch as the head of a PR. The
requirements below that say "the skill" apply to this command.

#### Scenario: Started by the run command
- **WHEN** `/jois-code:run` reaches the PR stage
- **THEN** it can start `jois-git:write-pr` with the Skill tool, and the command stops at its confirmation word

#### Scenario: Not offered unprompted
- **WHEN** a session starts with the command installed and the user has not asked for a PR
- **THEN** Claude SHALL NOT start it on its own, except as the PR stage of `/jois-code:run`

#### Scenario: Refuses the default branch
- **WHEN** the command is invoked while on `main` and `main` has no commits beyond `origin/main`
- **THEN** it SHALL open no PR and SHALL say that there are no commits to open a PR for

#### Scenario: Default branch is never a PR head
- **WHEN** the command opens PRs from commits made on `main`
- **THEN** every PR head SHALL be a new branch and none SHALL be `main`

#### Scenario: Single entry point
- **WHEN** the toolkit is installed
- **THEN** `/jois-git:write-pr` SHALL exist and no `write-pr` skill SHALL be copied from the toolkit

### Requirement: PRs grouped by concern and confirmed
The skill SHALL propose groups of the branch's commits since the remote base branch, each one logical unit of work, and SHALL wait for the user to confirm them before it creates anything. Refactoring and feature commits SHALL NOT share a group. A group that depends on no other group SHALL be based on the default branch directly. In stack mode, which the `pr-stack-opening` spec defines, the skill SHALL keep one PR per branch instead of grouping.

#### Scenario: Small branch
- **WHEN** all commits on the branch form one concern
- **THEN** the skill SHALL propose a single PR

#### Scenario: Mixed branch
- **WHEN** the branch holds a refactor and an unrelated feature
- **THEN** the skill SHALL propose separate PRs for them and SHALL NOT create any until the user confirms

#### Scenario: Dependent groups
- **WHEN** a later group depends on an earlier one
- **THEN** its PR SHALL be based on the earlier group's branch and the skill SHALL tell the user to rebase it after the earlier PR merges, or to run `/jois-git:land`

#### Scenario: Local base branch is behind the remote
- **WHEN** the local base branch lacks commits that are already on the remote base and the current branch was cut from the remote base
- **THEN** the skill SHALL list only the commits the branch adds and SHALL NOT count the merged commits in any group or size

#### Scenario: Independent groups
- **WHEN** a split gives three groups and the second and third depend on no other group
- **THEN** the skill SHALL base the PRs of the second and third group on the default branch and not on the group before them

#### Scenario: Supporting commits
- **WHEN** the branch holds a feature commit and test, docs or OpenSpec archive commits that belong to it
- **THEN** those commits SHALL join the feature's group, and they SHALL form their own group only when the whole branch is that kind of change

#### Scenario: Large group
- **WHEN** a group has more than about 400 changed lines
- **THEN** the skill SHALL flag it

#### Scenario: Stack mode
- **WHEN** the command runs as `write-pr stack feat/a feat/b`
- **THEN** the skill SHALL propose one PR for each of the two branches, whatever concerns their commits hold

### Requirement: PR content follows the template
Each PR SHALL have a conventional-commit title (`type(scope): subject`) that is the commit subject
for a single-commit group and a new title otherwise. The body SHALL follow the template: a summary
that explains why, the type of change ticked from the commit types (breaking when a commit is
marked `!` or `BREAKING CHANGE`), the commit titles under changes made, and a testing section. The
testing section SHALL hold the automated and manual checkboxes, an Author Verification subsection and
a How to Test This PR subsection. The Related Issues section SHALL be omitted when there are no
related issues. The body SHALL have no visual-proof section and SHALL NOT end with an attribution line.

A group SHALL need no tests when its commit type is `chore`, `build`, `ci`, `docs` or `revert` and the
group's diff changes no behavior. The command SHALL judge that from the diff and SHALL NOT use a list of
repository paths. Executable code, tests, migrations and files that instruct an agent or tool (prompts,
skills, commands, hooks, workflows) SHALL count as behavior; a file extension SHALL be only a hint. When
the judgment is uncertain the group SHALL be treated as needing tests. For a group that needs no tests the body SHALL omit the whole
testing section (How Has This Been Tested?, Author Verification and How to Test This PR) and the summary
SHALL be one sentence that leads with why. The presentation SHALL state, for each group, whether it needs
tests and why, so the author can change it.

#### Scenario: Testing section
- **WHEN** a group adds or changes test files
- **THEN** the body SHALL list those tests and tick the automated-tests box

#### Scenario: Manual test results from OpenSpec
- **WHEN** the branch has an OpenSpec change whose `tasks.md` records verification tasks with observed results, and at least one is a manual check, meaning a command run or behavior observed by hand
- **THEN** Author Verification SHALL hold one bullet per check with the command or input and the recorded result, and the manual-testing box SHALL be ticked

#### Scenario: No recorded manual testing
- **WHEN** Author Verification holds no manual check
- **THEN** the manual-testing box SHALL stay unticked

#### Scenario: No hard-coded counts
- **WHEN** the body reports a test count or similar figure
- **THEN** that figure SHALL come from a recorded result and SHALL NOT be a value fixed in the template

#### Scenario: Chore touching only config or docs
- **WHEN** a `chore` group's diff changes only a manifest and prose documentation
- **THEN** the body SHALL have a one-sentence summary, the type of change and the changes made, and SHALL have no testing section

#### Scenario: Chore that changes behavior
- **WHEN** a `chore` group's diff changes a command or skill file that instructs an agent, even though the file is Markdown
- **THEN** the group SHALL be treated as needing tests and the body SHALL keep the testing section

#### Scenario: Uncertain judgment
- **WHEN** the command cannot tell whether a `chore` group's diff changes behavior
- **THEN** the group SHALL be treated as needing tests

#### Scenario: Author overrides the judgment
- **WHEN** the presentation says a group needs no tests and the author replies that it does
- **THEN** the next presentation SHALL show the testing section for that group

#### Scenario: No attribution line in the body
- **WHEN** the command writes a PR body
- **THEN** the body SHALL end with its last template section or the last change line, with no attribution or generated-by line added

### Requirement: Author verification is recorded, not invented
The skill SHALL draft Author Verification from the matching OpenSpec `tasks.md` and from the conversation it runs in. It SHALL NOT state an observed result that no source records. A source is a `tasks.md` result, a test, build or lint command whose output is visible in the conversation, or the user's answer. A checked verification task with no recorded result SHALL yield a flagged bullet that names the check without a result. A task that is not verification SHALL NOT yield a bullet.

#### Scenario: Result recorded
- **WHEN** a verification task in `tasks.md` records an observed result
- **THEN** its bullet SHALL carry that result

#### Scenario: Checked task without a result
- **WHEN** a verification task is checked and records no result
- **THEN** its bullet SHALL name the check, SHALL NOT state an outcome, and SHALL be flagged

#### Scenario: Test run seen in the conversation
- **WHEN** the conversation shows `npm test` run in `web/` with its output and the group's diff changes files under `web/`
- **THEN** Author Verification SHALL hold a bullet with that command and the outcome and counts the output shows

#### Scenario: Run covers another directory
- **WHEN** the conversation shows tests run only in `api/` and the group's diff changes only files under `web/`
- **THEN** that run SHALL NOT yield a bullet for the group

#### Scenario: Edited after the run
- **WHEN** a file in the group's diff was edited in the conversation after the test run
- **THEN** the run SHALL NOT be used as the group's result and the skill SHALL tell the user it is out of date

#### Scenario: Failed run
- **WHEN** the latest run of a command in the conversation failed
- **THEN** the skill SHALL NOT report it as a pass and SHALL tell the user it failed

#### Scenario: Fresh or summarized conversation
- **WHEN** the command is run in a new session or the earlier history is summarized
- **THEN** the conversation SHALL contribute no bullet and the skill SHALL use `tasks.md`, the documented tests and the user

#### Scenario: Gaps across several groups
- **WHEN** two groups each lack recorded verification from every source and no document states a test command for either
- **THEN** the skill SHALL ask the user once for both and SHALL NOT ask per group

#### Scenario: No OpenSpec change
- **WHEN** the group's commits touch no OpenSpec change and the conversation holds no usable run
- **THEN** the skill SHALL run the documented tests, and SHALL ask the user what verification they ran only when no document states a command for the group

#### Scenario: Nothing to report
- **WHEN** the user says they ran no verification
- **THEN** Author Verification SHALL state that none was recorded and the manual box SHALL stay unticked

#### Scenario: Group needs no tests
- **WHEN** a group needs no tests and has no recorded verification
- **THEN** the skill SHALL NOT ask the user about it and SHALL NOT write an Author Verification subsection for it

#### Scenario: Mixed groups
- **WHEN** one group needs no tests and another needs tests, has no recorded verification and has no documented test command
- **THEN** the skill SHALL ask the user once, about the second group only

### Requirement: Reviewer steps are grounded and sourced
The skill SHALL suggest How to Test This PR steps from the group's commits and diff, its `tasks.md`,
the commands run in the conversation and the repository's own documents. Each step SHALL be a checkout
step, a run step or a read step. The steps SHALL target the behavior the group changes: for a fix, how
to confirm the fix; for a feature, how to exercise it; the repository's general test command MAY follow
but SHALL NOT be the only step when the group's own tests or checks can be named. A run step SHALL use a
command that a document states and that the diff points to, or a command that the conversation shows was
run, and every path in it SHALL exist in the checkout; a step failing that check SHALL be dropped. The
skill SHALL NOT invent a command or flag that neither a document nor the conversation shows. The skill
SHALL show each step and each verification bullet with its source when it presents the PR (`tasks.md`
with or without a recorded result, `chat`, `repo docs`, `inferred from diff` or `user`), and SHALL NOT
include those source tags in the PR body. A group that needs no tests SHALL have no steps.

#### Scenario: Documented command the diff points to
- **WHEN** the diff changes files under a directory whose documented test command is known
- **THEN** a run step SHALL use that command

#### Scenario: Path missing from the checkout
- **WHEN** a candidate run step names a script or path that does not exist
- **THEN** the skill SHALL drop that step

#### Scenario: Undocumented command
- **WHEN** the diff adds a script and no document says how to run it
- **THEN** the skill SHALL NOT suggest a run step for it and MAY suggest a read step

#### Scenario: Sources shown only to the author
- **WHEN** the skill presents a PR for confirmation
- **THEN** each bullet and step SHALL show its source, including `chat` for a conversation run, and the PR body that is opened SHALL carry none

#### Scenario: Fix targets the fix
- **WHEN** a `fix` group adds a test that covers the fixed behavior
- **THEN** the steps SHALL name that test and the behavior it confirms, and SHALL NOT be only the repository's full test command

#### Scenario: Command from the conversation
- **WHEN** the conversation shows the author reproducing the bug with a command and confirming the fix with it
- **THEN** a run step MAY use that command with source `chat`, even if no document states it

#### Scenario: Summarized conversation
- **WHEN** the earlier history is summarized
- **THEN** the conversation SHALL contribute no step

#### Scenario: Group needs no tests
- **WHEN** a group needs no tests
- **THEN** the body SHALL have no How to Test This PR subsection

### Requirement: Diff self-review before opening
Before proposing a PR the skill SHALL scan the group's diff. It SHALL block, naming the file, when
the diff contains a secret, credential, `.env` file or build artifact. It SHALL warn, and not block,
on debug prints and commented-out code.

#### Scenario: Secret in the diff
- **WHEN** a group's diff adds a `.env` file or an API key
- **THEN** the skill SHALL NOT create that PR and SHALL name the file

#### Scenario: Debug print in the diff
- **WHEN** a group's diff adds a `console.log` or `print` call
- **THEN** the skill SHALL warn and SHALL still allow the PR

### Requirement: Confirmation before publishing
The skill SHALL show each PR's title, body, base and head and name a confirmation word before it pushes or creates a PR, and SHALL proceed only when the user types that word. It SHALL use a plain `git push` and SHALL NOT force-push. If an open PR already exists for the branch, it SHALL report it and open nothing, except in stack mode, where the other branches of the stack SHALL still get theirs.

#### Scenario: Word not typed
- **WHEN** the user replies with anything other than the confirmation word
- **THEN** nothing SHALL be pushed, no PR created and the default branch left as it was

#### Scenario: PR already open
- **WHEN** an open PR already exists for the branch
- **THEN** the skill SHALL report it and SHALL NOT push or create another

#### Scenario: Reset is announced
- **WHEN** the command was invoked on `main` with commits ahead of `origin/main`
- **THEN** the presentation SHALL state that local `main` will be set to `origin/main` after the PRs are pushed, so that the word authorizes the reset

#### Scenario: PR already open in a stack
- **WHEN** stack mode runs for `feat/a` and `feat/b` and only `feat/a` has an open PR
- **THEN** the skill SHALL report that PR and SHALL still propose one for `feat/b`

### Requirement: Default branch is reset after publishing
When invoked on the default branch with commits ahead of the remote default branch, the skill SHALL
create each PR branch from those commits, publish the PRs, and only then set the local default branch
to the remote default branch with `git branch -f`. It SHALL NOT use `git reset --hard`, so uncommitted
changes survive. It SHALL NOT reset the default branch unless every commit ahead of the remote is on a
branch that has been pushed, and it SHALL NOT reset it if any push or PR creation failed. It SHALL
finish on a branch other than the default branch.

#### Scenario: One group from main
- **WHEN** all commits ahead of `origin/main` form one group and the user types the confirmation word
- **THEN** the skill SHALL create the branch from `main`, push it, open the PR, set local `main` to `origin/main` and finish on the new branch

#### Scenario: Several groups from main
- **WHEN** the commits ahead of `origin/main` form two groups
- **THEN** the skill SHALL branch each group from `origin/main`, push both, open both PRs, set local `main` to `origin/main` and finish on one of the new branches

#### Scenario: Push fails
- **WHEN** a push or `gh pr create` fails on one of the branches
- **THEN** local `main` SHALL keep its commits and the skill SHALL report the failure

#### Scenario: Uncommitted changes
- **WHEN** the working tree has uncommitted changes when `main` is reset
- **THEN** those changes SHALL remain in the working tree

### Requirement: Branch names follow a convention
A branch the skill creates SHALL be named `<type>/<ticket>-<slug>` when a commit message in the group
or the current branch name references a ticket, and `<type>/<slug>` otherwise. The skill SHALL NOT
invent a ticket. The type SHALL be a commit type: `feat`, `fix`, `refactor`, `perf`, `style`, `docs`, `test`,
`build`, `ci`, `chore` or `revert`. The slug SHALL be lowercase kebab-case made of letters, digits and hyphens, two to four words,
imperative, and SHALL NOT be a bare `fix`, `update` or `test`. A ticket id SHALL keep the case the
tracker writes it, and a GitHub issue `#123` SHALL appear as `123`. If the name already exists
locally or on `origin`, the skill SHALL propose another name and SHALL NOT reuse or overwrite it. It
SHALL NOT rename the current branch.

#### Scenario: No ticket
- **WHEN** a feature group has no ticket reference
- **THEN** the branch SHALL be named like `feat/add-oauth-login`

#### Scenario: Jira ticket
- **WHEN** a commit message in a fix group says `Fixes PROJ-456`
- **THEN** the branch SHALL be named like `fix/PROJ-456-prevent-negative-quantity`

#### Scenario: GitHub issue
- **WHEN** a commit message in a fix group says `Closes #123`
- **THEN** the branch SHALL be named like `fix/123-prevent-negative-quantity`

#### Scenario: Type matches the commit type
- **WHEN** a group's commits are `refactor` commits
- **THEN** the branch SHALL start with `refactor/` and SHALL NOT start with `feature/` or `bugfix/`

#### Scenario: Name already taken
- **WHEN** `feat/add-oauth-login` already exists locally or on `origin`
- **THEN** the skill SHALL propose a different name and SHALL NOT push to the existing one

#### Scenario: Current branch kept
- **WHEN** the command is invoked on a feature branch with one group
- **THEN** the PR head SHALL be the current branch under its existing name

### Requirement: The skill never merges
The command SHALL NOT merge a PR or enable auto-merge, on either host. A hook declared in the command's
frontmatter SHALL block, from the moment the command is invoked: `gh pr merge`, `--auto` on a `gh pr`
command, and `gh api` calls that merge; and `glab mr merge`, its alias `glab mr accept`, `--auto-merge`
and `--when-pipeline-succeeds` on a `glab mr` command, and `glab api` calls that merge. The hook SHALL
also block these when `glab` or `gh` is called by its full path or with the `.exe` suffix.

#### Scenario: Merge attempted after the skill is invoked
- **WHEN** a merge command is attempted in a session where `/jois-git:write-pr` has been invoked
- **THEN** the hook SHALL block it and the PR SHALL stay open

#### Scenario: GitLab merge
- **WHEN** `glab mr merge 5 --squash` is attempted after the command is invoked
- **THEN** the hook SHALL block it

#### Scenario: GitLab alias
- **WHEN** `glab mr accept 5` is attempted after the command is invoked
- **THEN** the hook SHALL block it

#### Scenario: Auto-merge flag on create
- **WHEN** `glab mr create --auto-merge` is attempted after the command is invoked
- **THEN** the hook SHALL block it

#### Scenario: GitLab merge through the API
- **WHEN** a `glab api` call that merges a merge request is attempted
- **THEN** the hook SHALL block it

#### Scenario: Full path to glab
- **WHEN** `"C:\Program Files\glab\glab.exe" mr merge 5` is attempted
- **THEN** the hook SHALL block it

#### Scenario: Commands that do not merge
- **WHEN** `glab mr create`, `glab mr list` or `glab mr update` is run without an auto-merge flag
- **THEN** the hook SHALL NOT block it

### Requirement: Merge-order summary
When it finishes, the skill SHALL list every PR it opened with number, title, URL and base, in the
order the user should merge them, with a merge command for each: `gh pr merge` on GitHub and
`glab mr merge` on GitLab. Dependent PRs SHALL come in stack order; independent PRs SHALL be marked as
any order. A PR that no other opened PR is based on SHALL be given `gh pr merge <number> -s -d` on
GitHub and `glab mr merge <number> --squash --remove-source-branch` on GitLab. A PR that another opened
PR is based on SHALL be given `gh pr merge <number> -s` or `glab mr merge <number> --squash`, without the
branch-deleting option, because deleting its branch closes the PR based on it and that PR can then be
neither retargeted nor reopened. For each later PR in a stack the summary SHALL then list, in order,
rebasing it onto the base branch, pushing it with `--force-with-lease`, retargeting it to the base branch
(`gh pr edit <n> --base <base>` or `glab mr update <n> --target-branch <base>`), and deleting the earlier
branch. It SHALL run none of these commands.

#### Scenario: Stacked PRs
- **WHEN** the skill opened PR 31 and PR 32 where 32 is based on 31's branch
- **THEN** the summary SHALL list 31 before 32, give 31 a merge command without the branch-deleting option, and list the rebase, force-with-lease push, retarget and branch deletion for 32 after 31 merges

#### Scenario: Independent PRs
- **WHEN** the skill opened two PRs that are not based on each other
- **THEN** the summary SHALL mark them any order and give each the branch-deleting option

#### Scenario: Last PR in a stack
- **WHEN** the skill opened PR 31 and PR 32 where 32 is based on 31's branch
- **THEN** the merge command for 32 SHALL include the branch-deleting option

#### Scenario: GitLab merge commands
- **WHEN** the skill opened merge requests 1 and 2 on GitLab where 2 is based on 1's branch
- **THEN** the summary SHALL give `glab mr merge 1 --squash` and `glab mr merge 2 --squash --remove-source-branch`

#### Scenario: No PR opened
- **WHEN** the skill stopped before creating any PR
- **THEN** the summary SHALL say that none were opened and why

### Requirement: PR body is passed from a file
The skill SHALL write each PR body, without the source tags, to a temporary file outside the repository
using the file-writing tool, and SHALL pass it to `gh pr create` with `--body-file <path>` or to
`glab mr create` with `--description-file <path>`. It SHALL NOT put the body inline in the shell command
text. The merge-blocking hook SHALL still block shell command text that contains the merge words, so a
body is never written from a shell command.

#### Scenario: Body quotes the hook message
- **WHEN** a PR body contains the words of the hook's own message, including `gh pr merge` or `glab mr merge`
- **THEN** the PR SHALL be created and the hook SHALL NOT block it

#### Scenario: Merge words in other command text
- **WHEN** any shell command contains `gh pr merge` or `glab mr merge` in its text after the command has been invoked
- **THEN** the hook SHALL still block it

#### Scenario: Body file stays out of the repository
- **WHEN** the skill writes a body file
- **THEN** the file SHALL be outside the repository's working tree and SHALL NOT appear in `git status`

### Requirement: PR update command
The toolkit SHALL include a command `jois-git:update-pr`, the single file
`toolkit/commands/jois-git/update-pr.md`, that updates the open PR or merge request of the current
branch on GitHub or GitLab. It SHALL NOT declare `disable-model-invocation: true`, so `/jois-code:run`
can start it with the Skill tool to refresh the PR after a fix from review. It SHALL still restack,
push or edit nothing before the user types its confirmation word, whoever started it. It SHALL carry the
PR body template, the ticking rules and the verification rules inside it, and SHALL be complete when
copied by hand. It SHALL find the PR with the current branch as head. If no open PR exists it SHALL
change nothing and SHALL tell the user to use `/jois-git:write-pr`. It SHALL NOT merge a PR or enable
auto-merge, and a hook in its frontmatter SHALL block the same merge commands and flags as the hook of
`write-pr`, on both hosts, from the moment it is invoked.

#### Scenario: Started by the run command
- **WHEN** `/jois-code:run` reaches the PR stage of a branch with an open PR
- **THEN** it can start `jois-git:update-pr` with the Skill tool, and the command stops at its confirmation word

#### Scenario: Not offered unprompted
- **WHEN** a session starts with the command installed and the user has not asked for a PR update
- **THEN** Claude SHALL NOT start it on its own, except as the PR stage of `/jois-code:run`

#### Scenario: No open PR
- **WHEN** the command is invoked on a branch with no open PR
- **THEN** it SHALL push nothing, edit nothing and tell the user to use `/jois-git:write-pr`

#### Scenario: Merge attempted
- **WHEN** a merge command is attempted in a session where `/jois-git:update-pr` has been invoked
- **THEN** the hook SHALL block it and the PR SHALL stay open

#### Scenario: GitLab merge attempted
- **WHEN** `glab mr merge 5` is attempted in a session where `/jois-git:update-pr` has been invoked
- **THEN** the hook SHALL block it

### Requirement: Update is confirmed before anything is published
The update command SHALL present everything it will do, namely any restack, any push, and the new title and body with a diff against the live body, and name a confirmation word before it restacks, pushes or edits the PR. Before the word it SHALL do only the local rebase that the `pr-branch-sync` spec defines, and the presentation SHALL name it. It SHALL proceed only when the user types that word.

#### Scenario: Word not typed
- **WHEN** the user replies with anything other than the confirmation word
- **THEN** nothing SHALL be restacked, pushed or edited, and the remote branch and the PR SHALL be as they were

#### Scenario: Body diff shown
- **WHEN** the command has a regenerated body
- **THEN** the presentation SHALL show the difference between the live body and the new body, not only the new body

#### Scenario: Body quotes the hook message
- **WHEN** the new body contains the words of the hook's own message, including `gh pr merge` or `glab mr merge`
- **THEN** the PR SHALL be edited and the hook SHALL NOT block it

#### Scenario: Plain push
- **WHEN** the branch has commits the remote head lacks and neither a restack nor a rebase was needed
- **THEN** the command SHALL push with a plain `git push`

### Requirement: Restack after the base PR merged
When the PR's base is a branch other than the default branch, the PR under it has merged and the base
branch still exists, the update command SHALL offer to restack: rebase the branch onto the remote
default branch from the old base with `git rebase --onto`, retarget the PR to the default branch with
`gh pr edit --base` or `glab mr update --target-branch`, and then push with `--force-with-lease`.

#### Scenario: Stacked PR after its base merged
- **WHEN** PR 32 is based on `feat/a`, PR 31 from `feat/a` has merged and `feat/a` still exists
- **THEN** the command SHALL propose rebasing `feat/b` onto `origin/main` from the old base, retargeting PR 32 to `main` and then a `--force-with-lease` push

#### Scenario: Base still open
- **WHEN** the PR's base branch has an open PR
- **THEN** the command SHALL NOT restack

#### Scenario: Rebase conflict
- **WHEN** the rebase stops on a conflict
- **THEN** the command SHALL abort the rebase, leave the branch unchanged and report the conflict

#### Scenario: Base branch deleted
- **WHEN** the PR is closed because its base branch was deleted
- **THEN** the command SHALL change nothing and tell the user to use `/jois-git:write-pr`

#### Scenario: Push fails after the retarget
- **WHEN** PR 32 was retargeted to `main` and the push then fails
- **THEN** the command SHALL retarget PR 32 back to `feat/a`, put the local branch back and report the failure

### Requirement: PR body is refreshed from the branch
The update command SHALL regenerate the body from the same template, ticking rules and verification
rules as `jois-git:write-pr`, from the commits the PR now holds, and SHALL keep the title unless the user
asks to change it or it no longer fits the commits. A verification bullet SHALL state no result its
source lacks. It SHALL tell the user when the live body has content that the new body drops.

#### Scenario: Commit added after the PR was opened
- **WHEN** the branch gained a commit after the PR was opened
- **THEN** the new body's Changes Made SHALL list that commit and the presentation SHALL show it in the diff

#### Scenario: Title kept
- **WHEN** the user did not ask for a new title and the existing title still fits the commits
- **THEN** the command SHALL NOT change the title

#### Scenario: Hand-written content in the live body
- **WHEN** the live body holds text that the template does not produce
- **THEN** the presentation SHALL name that text as dropped and the command SHALL keep it only if the user says so

### Requirement: Shared PR sections stay identical
The docs check SHALL fail and name both files when the "PR body template", "Author Verification" or
"Sync with the default branch" section of `toolkit/commands/jois-git/update-pr.md` differs from the same
section of `toolkit/commands/jois-git/write-pr.md`.

#### Scenario: Sections differ
- **WHEN** the "PR body template" section of `update-pr.md` differs from that of `write-pr.md`
- **THEN** the docs check SHALL fail and name both files

#### Scenario: Sync sections differ
- **WHEN** the "Sync with the default branch" section of the two files differs
- **THEN** the docs check SHALL fail and name both files

#### Scenario: Sections match
- **WHEN** all three sections are identical in the two files
- **THEN** the docs check SHALL NOT report them

### Requirement: Commands stay out of the session listing
Every command file under `toolkit/commands/` SHALL declare `disable-model-invocation: true` in its frontmatter, so its description is not loaded into a new session while the user can still run it by name. The exceptions are in "Commands that another command starts omit the flag". Skills and the `/opsx:*` commands are not covered. The docs check SHALL fail and name any other command file without the flag.

#### Scenario: Command is hidden but runnable
- **WHEN** a new session starts with the commands installed
- **THEN** no description of a command outside the exception list SHALL appear in `/context`, and typing `/jois-git:stage` SHALL still run it

#### Scenario: Flag is missing
- **WHEN** a command file under `toolkit/commands/` outside the exception list lacks the flag
- **THEN** the docs check SHALL fail and name the file

#### Scenario: Triage keeps the flag
- **WHEN** the docs check reads `triage.md`
- **THEN** it SHALL fail if the flag is missing, because triage is not in the exception list

### Requirement: Commands that another command starts omit the flag
The Skill tool refuses a command with the flag, so these SHALL NOT need it: `jois-code:validate`, `jois-code:review`, `jois-code:apply`, `jois-code:archive`, `jois-code:run`, `jois-code:run-slices`, `jois-code:run-changes`, `jois-git:write-pr` and `jois-git:update-pr`. The docs check SHALL hold that list in one place.

#### Scenario: Stage commands of the run
- **WHEN** the docs check reads `apply.md`, `archive.md`, `write-pr.md` and `update-pr.md`
- **THEN** it SHALL NOT require the flag on them

#### Scenario: Run started by take-it-away
- **WHEN** the docs check reads `run.md` and `take-it-away.md`
- **THEN** it SHALL require the flag on `take-it-away.md` and not on `run.md`

#### Scenario: Slice queue started by take-it-away
- **WHEN** the docs check reads `run-slices.md`
- **THEN** it SHALL NOT require the flag on it

#### Scenario: Change queue started by take-it-away
- **WHEN** the docs check reads `run-changes.md`
- **THEN** it SHALL NOT require the flag on it

### Requirement: Installer works with no skills
The installer and the docs check SHALL work when `toolkit/skills/` is missing or empty, because the toolkit may ship only commands and rules. The helper that computes an item's content hash and version SHALL live under `toolkit/install/`, not inside a skill, so the installer does not depend on any skill.

#### Scenario: No skills folder
- **WHEN** the installer runs `-List` or an install and `toolkit/skills/` does not exist
- **THEN** it SHALL complete and install the commands and rules without error

#### Scenario: Hash helper is independent of skills
- **WHEN** `toolkit/skills/` is absent
- **THEN** the installer SHALL still find its hash helper at `toolkit/install/Get-ItemHash.ps1`

### Requirement: OpenSpec setup command
The toolkit SHALL include a command `jois-init:opsx`, the single file
`toolkit/commands/jois-init/opsx.md`, that sets OpenSpec up in the project it runs in. The `/opsx:*`
commands are generated by `openspec` and SHALL NOT be stored or patched by the toolkit. The command
SHALL, asking before each write: run `openspec init` when the project has no `openspec/` folder, and
merge its guidance into `openspec/config.yaml`, which is its one essential write. It SHALL read the
global `workflows` and report it, and SHALL NOT read, set or require the global `delivery`, and SHALL
NOT run `openspec update`, so it works the same whether the `/opsx:*` commands are installed in the
project or globally. It SHALL ask for each write as its own question, in plain words, saying why the
write is needed and whether it affects only this project or every project on the machine. It SHALL be
the only writer of that guidance, and the installer SHALL NOT touch `openspec/`.

#### Scenario: Fresh project
- **WHEN** the command runs in a project with no `openspec/` folder
- **THEN** it SHALL ask, run `openspec init`, then merge the guidance into the new `openspec/config.yaml`

#### Scenario: Existing project with global commands
- **WHEN** the command runs in a project that has `openspec/` and no OpenSpec skills or commands under `.claude/`, because they are installed globally
- **THEN** it SHALL NOT run `openspec init` or `openspec update`, SHALL NOT change `delivery`, and SHALL write only the guidance to `openspec/config.yaml`

#### Scenario: No delivery or update step
- **WHEN** the command runs in any project
- **THEN** it SHALL NOT run `openspec config set delivery` or `openspec update`

#### Scenario: Config has the project's own settings
- **WHEN** `openspec/config.yaml` already has `context`, `rules` or other `operations.*.guidance` entries
- **THEN** the command SHALL keep every one of them and add only its own block

#### Scenario: Re-run
- **WHEN** the command runs again and its block is already in `openspec/config.yaml`
- **THEN** it SHALL replace that block in place, between its begin and end comment markers, and SHALL NOT add a second copy

#### Scenario: Workflows include apply and archive
- **WHEN** the global `workflows` lists `apply` and `archive`
- **THEN** the command SHALL report `workflows=ok` and SHALL NOT ask about the setting

#### Scenario: Workflows missing apply or archive
- **WHEN** the global `workflows` lacks `apply` or `archive`
- **THEN** the command SHALL say in plain words that the commit-stop guidance will not take effect for the missing operation, SHALL offer to fix the global setting as its own optional question that names it as affecting every project, and SHALL NOT change it without a yes

#### Scenario: Each write is asked separately
- **WHEN** the command needs more than one write (init, guidance, optional workflows fix)
- **THEN** it SHALL ask one question per write and SHALL NOT combine them in a single yes/no

#### Scenario: One-line report
- **WHEN** the command finishes
- **THEN** it SHALL print one line stating the OpenSpec version, whether `openspec/` was present, the `workflows` result, whether the guidance was added, replaced or unchanged, and whether the commit rule was found

#### Scenario: Commit rule not installed
- **WHEN** `~/.claude/rules/jois-git-commit-hygiene.md` does not exist
- **THEN** the command SHALL say so and name `Install-Toolkit.ps1`, and SHALL NOT copy the rule itself

### Requirement: Guidance points at the commit rule
The guidance the command writes for `apply` and `archive` SHALL tell the agent to follow the
`jois-git-commit-hygiene` rule at each commit and SHALL NOT restate that rule's steps.

#### Scenario: One source for the commit steps
- **WHEN** the rule's confirmation steps change
- **THEN** only `toolkit/rules/jois-git-commit-hygiene.md` SHALL need editing

### Requirement: Jois command files are versioned
Each command file under `toolkit/commands/jois-git/`, `toolkit/commands/jois-init/`, `toolkit/commands/jois-code/`, `toolkit/commands/jois-docs/` and `toolkit/commands/jois-story/` SHALL declare `metadata.version` (semver) and `metadata.last_updated`
(a date) in its frontmatter, and the docs check SHALL fail and name a file where either is missing or
malformed.

#### Scenario: Missing version
- **WHEN** `toolkit/commands/jois-git/stage.md` has no `metadata.version`
- **THEN** the docs check SHALL fail and name the file

#### Scenario: Setup command is checked too
- **WHEN** `toolkit/commands/jois-init/opsx.md` has no `metadata.last_updated`
- **THEN** the docs check SHALL fail and name the file

#### Scenario: Orchestrator command is checked too
- **WHEN** `toolkit/commands/jois-code/apply.md` has no `metadata.version`
- **THEN** the docs check SHALL fail and name the file

#### Scenario: Docs command is checked too
- **WHEN** `toolkit/commands/jois-docs/meeting-minutes.md` has no `metadata.version`
- **THEN** the docs check SHALL fail and name the file

#### Scenario: Story command is checked too
- **WHEN** `toolkit/commands/jois-story/propose.md` has no `metadata.version`
- **THEN** the docs check SHALL fail and name the file

### Requirement: Agents source of truth
The repository SHALL keep every custom Claude Code agent under `toolkit/agents/`. Each entry directly
under it SHALL be a single `.md` file with `name`, `description` and `tools` frontmatter, and is the
unit the installer acts on.

#### Scenario: Agent file is one unit
- **WHEN** `toolkit/agents/task-applier.md` exists
- **THEN** the installer SHALL treat `task-applier.md` as one agent item and copy that file

#### Scenario: Agent without a tool list
- **WHEN** an agent file under `toolkit/agents/` has no `tools` frontmatter
- **THEN** the docs check SHALL fail and name the file, because an omitted list inherits every tool

### Requirement: Task agent applies one group of tasks
The toolkit SHALL include an agent `task-applier` that applies one group of tasks of a plan, which is an OpenSpec change or a slice, handed to it by the orchestrating session with the verbatim task texts and the files to read. The agent's own text SHALL NOT name a slice file, an acceptance-criteria id or a specific orchestrating command: the orchestrating session's brief SHALL say what each task satisfies and how to verify it, and the agent SHALL follow that brief. It SHALL work through the tasks in order and SHALL stop at the first task that is blocked or failed, so that no later task is built on it. For each task it SHALL name in its report what the brief says the task satisfies, and when a task conflicts with that it SHALL stop and report `blocked: <question>` and SHALL NOT narrow, defer or drop specified behavior to make the task fit. Its tool list SHALL be limited to `Read`, `Grep`, `Glob`, `Edit`, `Write`, `Bash` and `Artifact`, it SHALL declare a turn limit of 50, and it SHALL carry a frontmatter `PreToolUse` hook on `Bash` that blocks a command that runs `git commit`, `git push` or `gh`. It SHALL NOT edit `tasks.md`, SHALL NOT edit or regenerate the `/opsx:*` commands, and SHALL NOT commit, push or call GitHub. When a task needs a decision it cannot make from the task text and the files it was given, it SHALL stop and report `blocked: <question>` and SHALL NOT guess.

#### Scenario: Commit attempted
- **WHEN** the agent runs a Bash command containing `git commit`
- **THEN** the hook SHALL block it with an error naming the rule, and nothing SHALL be committed

#### Scenario: Push or GitHub call attempted
- **WHEN** the agent runs a Bash command containing `git push` or `gh`
- **THEN** the hook SHALL block it

#### Scenario: Turn limit reached
- **WHEN** the agent reaches its turn limit before the group is done
- **THEN** its report SHALL say which tasks are done and which are not, so the orchestrator can dispatch the rest or ask the user

#### Scenario: Decision needed
- **WHEN** a task needs a choice that the task text and the files it was given do not settle
- **THEN** the agent SHALL end its report with `blocked: <question>` and make no change that depends on the answer

#### Scenario: Tasks in order
- **WHEN** the group has tasks 2.1, 2.2 and 2.3 and task 2.2 fails
- **THEN** the agent SHALL NOT start task 2.3, and its report SHALL say tasks 2.1 done, 2.2 failed and 2.3 not started

#### Scenario: Task conflicts with the spec
- **WHEN** a task would require dropping or narrowing a requirement, scenario or criterion that the brief names
- **THEN** the agent SHALL make no change that depends on it and SHALL end its report with `blocked:` naming the requirement and the conflict

#### Scenario: Same agent for either plan
- **WHEN** `/jois-code:apply` hands it a slice's group, or a session following the apply guidance hands it a change's group
- **THEN** the agent SHALL work the same way and SHALL take what each task satisfies and how to verify it from the brief

### Requirement: Task agent reports only what it saw
The agent's report SHALL, for each task of the group, list the files it changed; the commands it ran,
each with the result its output showed and any counts that output gave; the manual checks it made; the
items it could not verify; the requirement or scenario the task satisfies; and a single `result:`
clause for the task. The clause SHALL contain only commands and outcomes the agent ran and saw, and
SHALL be written so that the orchestrator can copy it into `tasks.md` without rewording. The report
SHALL NOT state a result the agent did not observe, and SHALL NOT quote a count its output did not
give.

#### Scenario: A command was run
- **WHEN** the agent runs a test command and its output shows 12 passed and 0 failed
- **THEN** the report SHALL list the command with that result, and the task's `result:` clause SHALL carry the same figures

#### Scenario: A check was not possible
- **WHEN** the agent could not run a check a task asked for
- **THEN** the report SHALL list it under unverified and the task's `result:` clause SHALL NOT claim it passed

#### Scenario: One result clause per task
- **WHEN** the group has three tasks and all are done
- **THEN** the report SHALL carry three `result:` clauses, each labeled with its task number

#### Scenario: Report shape for write-pr
- **WHEN** the orchestrator copies a `result:` clause into the task's line in `tasks.md`
- **THEN** `write-pr` SHALL read it as a task that records its outcome, with no change to `write-pr`

### Requirement: Apply orchestrator checks the agent is installed
The `jois-code:apply` command SHALL check that `task-applier` is installed in `~/.claude/agents/` or in the project's `.claude/agents/`. If it is not, the command SHALL say so, name `Install-Toolkit.ps1`, stop, and SHALL NOT copy the agent itself.

#### Scenario: Agent not installed
- **WHEN** `task-applier` is installed in neither folder
- **THEN** the command SHALL say so, name `Install-Toolkit.ps1`, stop, and SHALL NOT copy the agent itself

#### Scenario: Old agent name only
- **WHEN** only `opsx-task-applier.md` is installed
- **THEN** the command SHALL treat `task-applier` as not installed and say so

### Requirement: Apply orchestrator dispatches one group at a time
A group is one `##` section of `tasks.md`. The `jois-code:apply` command SHALL take groups in file order, skip a group with no pending task, hand a partly ticked group only its pending tasks, dispatch one group at a time, and wait for the report before the next dispatch.

#### Scenario: Groups in file order
- **WHEN** `tasks.md` has sections `## 1.`, `## 2.` and `## 3.` and section 1 has no pending task
- **THEN** the command SHALL skip section 1, dispatch section 2, and dispatch section 3 only after section 2's report and commit stop

#### Scenario: Resume a partly done group
- **WHEN** a section has tasks 3.1 ticked and 3.2 pending
- **THEN** the command SHALL hand the agent only task 3.2

### Requirement: Apply orchestrator announces and briefs each dispatch
Before each dispatch the `jois-code:apply` command SHALL say the group, its tasks, the files it expects the agent to touch, a rough time estimate labeled as an estimate, that there is no live timer, how to open the agent's transcript, and the agent's turn limit. It SHALL hand the agent the verbatim text of each pending task with its `Satisfies:` and `Verify:` lines, the path of `UC-<slice>.md` to read first, and the instruction not to edit `tasks.md`.

#### Scenario: Announcement before a dispatch
- **WHEN** the command is about to hand a group to the agent
- **THEN** it SHALL first say the group, its tasks, the files expected, the labeled estimate, that there is no live timer, where to open the transcript, and the agent's turn limit

#### Scenario: Agent briefed
- **WHEN** the command dispatches a group
- **THEN** the prompt SHALL carry the verbatim task texts with their `Satisfies:` and `Verify:` lines and the path of `UC-<slice>.md`, and SHALL tell the agent not to edit `tasks.md`

### Requirement: Apply orchestrator records outcomes in tasks.md
After each report the `jois-code:apply` command SHALL say in one line whether the group is done, failed or blocked. For each task whose report carries a `result:` clause it SHALL copy that clause verbatim into the task's line in `tasks.md` and tick the box, and it SHALL be the only writer of `tasks.md`.

#### Scenario: Outcome after a report
- **WHEN** the agent's report arrives
- **THEN** the command SHALL say in one line whether the group is done, failed or blocked, and for each task with a `result:` clause SHALL copy it verbatim into the task's line in `tasks.md` and tick the box

#### Scenario: Agent reports blocked
- **WHEN** the report ends with `blocked: <question>`
- **THEN** the command SHALL tick only the tasks that have a `result:` clause, ask the user the question, and dispatch the rest of the group again with the answer

#### Scenario: A task failed
- **WHEN** the report says a task failed
- **THEN** the command SHALL tick only the tasks with a `result:` clause, stop, and report what failed

### Requirement: Archive guidance commits the archive without asking
The archive guidance that `/jois-init:opsx` writes SHALL tell the session to commit the archived change by explicit path without a confirmation word, as the `jois-git-commit-hygiene` rule says, and never to push. When the argument ends with the word `run`, which `/jois-code:run` adds, the session SHALL drop that word, answer which change with the name, and sync the delta specs without asking. This repo's `openspec/config.yaml` SHALL hold the same block as the template.

#### Scenario: Manual archive
- **WHEN** the user runs `/opsx:archive add-login` on branch `feat/add-login`
- **THEN** the guidance tells the session to stage by explicit path and commit the archive without a confirmation word, and not to push

#### Scenario: Manual archive still asks its own questions
- **WHEN** the user runs `/opsx:archive add-login` without the word `run`
- **THEN** the guidance leaves archive's question about syncing the specs to the user

#### Scenario: Archive started by the run
- **WHEN** `/jois-code:run` starts `opsx:archive` with the argument `add-login run` on branch `feat/add-login`
- **THEN** the guidance tells the session to archive the change `add-login`, sync its specs without asking, commit without a confirmation word, and not to push

#### Scenario: Archive on main
- **WHEN** `opsx:archive` is about to commit on `main`
- **THEN** the guidance sends the session to the commit rule, which creates a feature branch before the commit

#### Scenario: Repo block matches the template
- **WHEN** the template block changes
- **THEN** the `jois-init:opsx` block of `operations.archive.guidance` in this repo's `openspec/config.yaml` is the same text

### Requirement: Apply orchestrator commits a checked group on an unprotected branch
The `jois-code:apply` command SHALL commit a finished group without a confirmation word when its tasks are all done, it is one concern, and nothing but its own files is staged or edited, creating a feature branch first on a protected branch as the `jois-git-commit-hygiene` rule says. It SHALL NOT run any test between groups. Otherwise it SHALL stop with nothing committed and say which condition failed.

#### Scenario: Passing group on a feature branch
- **WHEN** a group's tasks are all done on branch `feat/x` and only the group's files changed
- **THEN** the command SHALL stage those files by explicit path, commit them once, print the short hash and message, and take the next group without dispatching `test-runner`

#### Scenario: Group finished on main
- **WHEN** a group's tasks are all done while the branch is `main`
- **THEN** the command SHALL create a feature branch named after the slice or change, commit the group there and go on, and SHALL NOT commit on `main`

#### Scenario: Branch name cannot be read
- **WHEN** the command that reads the branch name fails
- **THEN** the command SHALL treat the branch as protected and create a feature branch before it commits

#### Scenario: Failing test run
- **WHEN** a test command in the final test task exits non-zero
- **THEN** that task SHALL run the fix loop, and the commits of earlier groups SHALL NOT have waited for any test

#### Scenario: A tracked file changes during the test run
- **WHEN** a tracked file outside the group's reported files differs from what the group reported
- **THEN** the command SHALL stop with nothing committed and SHALL NOT stage that file

#### Scenario: Group is more than one concern
- **WHEN** the group's diff is over about 200 lines or 5 files, or spans more than one layer
- **THEN** the command SHALL cut it into one commit per concern, and SHALL stop with nothing committed when one changed file holds two concerns

#### Scenario: Foreign changes present
- **WHEN** a file outside the group's reported files is staged or edited
- **THEN** the command SHALL NOT stage it and SHALL stop with nothing committed

### Requirement: Apply orchestrator commits within hygiene limits and never pushes
An automatic commit by the `jois-code:apply` command SHALL stage by explicit path, SHALL use a `type(scope): subject` message, and SHALL NOT use `git add .`, `-A`, `-a`, `--amend` or `--no-verify`. The command SHALL NOT run `git push` on any branch, and its `allowed-tools` SHALL NOT include `git push`.

#### Scenario: Message format
- **WHEN** the command commits a group automatically
- **THEN** the message SHALL read like `feat(toolkit): add test runner agent`, lowercase, imperative, without a trailing period

#### Scenario: No push
- **WHEN** the command has committed the last group on any branch
- **THEN** it SHALL NOT run `git push`

#### Scenario: Hook rejects the commit
- **WHEN** a pre-commit hook rejects the automatic commit
- **THEN** the command SHALL stop and report the rejection, and SHALL NOT retry or use `--no-verify`

#### Scenario: Commit fails
- **WHEN** `git commit` fails for another reason
- **THEN** the command SHALL stop and report the error instead of asking for a word

### Requirement: Apply front matter matches the commit behavior
The `allowed-tools` of `jois-code:apply` SHALL include `Bash(git commit:*)`, `Bash(git branch --show-current:*)` and `Bash(git switch -c:*)`. Its `description` SHALL say that the command commits a finished group by itself, creating a feature branch first on a protected branch, and its `metadata.version` and `metadata.last_updated` SHALL be raised.

#### Scenario: Front matter updated
- **WHEN** the command file is read
- **THEN** `allowed-tools` SHALL list the three git entries, `git push` SHALL be absent, and the description SHALL mention the automatic commit

### Requirement: Test runner agent reports test results
The toolkit SHALL include an agent `test-runner`, the single file `toolkit/agents/test-runner.md`, on the `haiku` model with the tools `Read, Grep, Glob, Bash` and no `Edit` or `Write`. Its own text SHALL NOT name a specific orchestrating command. It SHALL run only test commands that the project's own instructions name, choosing the suites that cover the files it is given, and SHALL install nothing. It SHALL report, per command, the exact command line, the exit code and the counts line as printed, and SHALL list the suites it did not run.

#### Scenario: Reported results
- **WHEN** the agent finishes a run
- **THEN** its report SHALL give each command line with its exit code and counts line, and the suites not run

#### Scenario: Dependencies missing
- **WHEN** a suite cannot run because dependencies are missing
- **THEN** the agent SHALL report it as could-not-run and SHALL NOT install anything

#### Scenario: No test command named
- **WHEN** the project's instructions name no test command for the given files
- **THEN** the agent SHALL report that no checks were found and run nothing

#### Scenario: Agent cannot commit or change files
- **WHEN** the agent tries `git commit`, `git push`, `gh` or `rm -rf`
- **THEN** its hook SHALL refuse the call

### Requirement: Apply orchestrator judges tests by exit code
The `jois-code:apply` command SHALL test only through the task in the last group of `tasks.md` that runs the tests. The command SHALL carry out that task itself by dispatching `test-runner`, not by sending it to `task-applier`. It SHALL count the tests as passed only when every reported command shows exit code 0, and a failure SHALL run the fix loop, with `test-runner` dispatched again after each fix round. It SHALL NOT dispatch `test-runner` after any other group or task. When `test-runner` is not installed, the command SHALL say so and name `Install-Toolkit.ps1` before it dispatches the last group.

#### Scenario: Summary says passed but no exit code
- **WHEN** the report of the test task says the tests passed but shows no exit code
- **THEN** the command SHALL treat the tests as not passed and run the fix loop

#### Scenario: Test runner not installed
- **WHEN** `test-runner.md` is in neither `~/.claude/agents/` nor the project's `.claude/agents/`
- **THEN** the command SHALL say so and name `Install-Toolkit.ps1`, and SHALL NOT stop the earlier groups

#### Scenario: Earlier groups never test
- **WHEN** a group other than the last is done
- **THEN** the command SHALL NOT dispatch `test-runner`

#### Scenario: Stall watch applies
- **WHEN** the transcript of the `test-runner` that runs the test task does not change for 3 minutes
- **THEN** the command SHALL raise the same stalled-agent alert as for a task applier

### Requirement: The last group of every task list ends with a test task
The tasks of an OpenSpec change and of a slice SHALL end, in the last group, with a task that runs the project's own test commands for the whole change and completes any fixes the failures need. For an OpenSpec change the tasks artifact rule SHALL ask for it. For a slice the `jois-story-plan` skill SHALL write it as the last task of the last flow group, with a `Satisfies:` line that names AC ids and step ids of that group's flow, and a `Verify:` line that names the test commands.

#### Scenario: OpenSpec change tasks
- **WHEN** `opsx:propose` writes `tasks.md`
- **THEN** the last group SHALL hold a task that runs the project's tests and fixes failures

#### Scenario: Slice tasks
- **WHEN** the plan skill drafts a slice's `tasks.md`
- **THEN** the last task of the last `## <flow>` group SHALL run the tests, and the file SHALL still pass the tasks check

### Requirement: Apply orchestrator never implements and stays advisory
The `jois-code:apply` command SHALL NOT implement a task itself, edit code, call `/opsx:apply`, or edit, copy or regenerate the `/opsx:*` commands. It SHALL be advisory: the toolkit adds no hook that blocks a session from running plain `/opsx:apply`.

#### Scenario: Plain apply unchanged
- **WHEN** a session runs `/opsx:apply` without `/jois-code:apply`
- **THEN** nothing SHALL block it from implementing tasks itself, and the toolkit SHALL NOT edit, copy or regenerate that command

#### Scenario: Orchestrator does not implement
- **WHEN** the command has a group to apply
- **THEN** it SHALL hand the group to `task-applier` and SHALL NOT make the tasks' code changes itself

### Requirement: Task agent description names its use
The `description` of `task-applier` SHALL state that the agent is dispatched for one group of tasks of an OpenSpec change or of a slice, by `/jois-code:apply` or by a session following the apply guidance of `/opsx:apply`, and that the main session SHALL NOT implement those tasks itself, so that the agent list alone tells a session when to use it. The description SHALL keep stating that the agent never commits, pushes, calls GitHub or edits `tasks.md`.

#### Scenario: Agent listed in a session
- **WHEN** a session lists `task-applier` among its available agents
- **THEN** the description SHALL say it is dispatched for one group of tasks, by either apply workflow, instead of the main session implementing them

#### Scenario: Limits still stated
- **WHEN** the description is read
- **THEN** it SHALL still say the agent never commits, pushes, calls GitHub or edits `tasks.md`

### Requirement: Agent files are versioned and checked
Each agent file under `toolkit/agents/` SHALL declare `metadata.version` (semver) and
`metadata.last_updated` (a date) in its frontmatter, and the docs check SHALL fail and name a file
where either is missing or malformed, or where `tools` is missing.

#### Scenario: Missing version
- **WHEN** `toolkit/agents/task-applier.md` has no `metadata.version`
- **THEN** the docs check SHALL fail and name the file

### Requirement: Task agent runs plain Bash commands
The `task-applier` agent SHALL run one plain command per Bash call, SHALL NOT chain `cd` with other commands and SHALL use the absolute paths it was given, and SHALL NOT run `rm -rf`, reporting any cleanup as left for the main session.

#### Scenario: One command per call
- **WHEN** the agent needs to list a folder and then check `git status`
- **THEN** it SHALL make two Bash calls and SHALL NOT join them with `;`, `&&` or `cd`

#### Scenario: Cleanup left to the main session
- **WHEN** a task leaves a folder that should be deleted
- **THEN** the agent SHALL NOT run `rm -rf` and its report SHALL say the cleanup is left for the main session

### Requirement: Task agent hook refuses rm -rf
The frontmatter `PreToolUse` hook on `Bash` of `task-applier` SHALL also block a command that runs `rm` with both a recursive and a force flag, in short or long form, with an error saying the cleanup is left for the main session. The toolkit SHALL NOT add an allow rule for `rm`.

#### Scenario: rm -rf attempted
- **WHEN** the agent runs a Bash command containing `rm -rf`
- **THEN** the hook SHALL block it at once with an error naming the rule, and no permission prompt SHALL be raised

#### Scenario: Split or long flags
- **WHEN** the agent runs `rm -r -f x` or `rm --recursive --force x`
- **THEN** the hook SHALL block it as it blocks `rm -rf`

#### Scenario: One flag only
- **WHEN** the agent runs `rm -r x` or `rm -f x`
- **THEN** the hook SHALL NOT block it

#### Scenario: No widened permissions
- **WHEN** the toolkit files are read
- **THEN** none SHALL add an allow rule for `rm`

### Requirement: Apply orchestrator watches a dispatched subagent
When the `jois-code:apply` command dispatches a group it SHALL start a `Monitor` on the subagent's transcript file, `subagents/agent-<id>.jsonl`, and SHALL stop the watch when the report arrives. The command's `allowed-tools` SHALL include `Monitor`.

#### Scenario: Watch started
- **WHEN** the command dispatches a group to `task-applier`
- **THEN** it SHALL start a `Monitor` on that subagent's transcript file before it waits for the report

#### Scenario: Watch stopped
- **WHEN** the subagent's report arrives
- **THEN** the command SHALL stop the watch

#### Scenario: Transcript not found
- **WHEN** the command cannot find the subagent's transcript file
- **THEN** it SHALL say the watch did not start and SHALL NOT skip it silently

### Requirement: Apply orchestrator flags a stalled subagent
If the watched transcript file has not changed for 3 minutes, the `jois-code:apply` command SHALL say in its own reply that the subagent looks stalled and is probably waiting for a permission approval, SHALL show the subagent's last tool call, and SHALL say how to open the subagent's transcript to approve it. It SHALL NOT report that all is well while the file is unchanged and SHALL NOT change any permission rule.

#### Scenario: Transcript quiet for 3 minutes
- **WHEN** the transcript file has not changed for 3 minutes before the report arrives
- **THEN** the command SHALL tell the user the subagent looks stalled and is probably waiting for an approval, show its last tool call, and say where to open the transcript

#### Scenario: Transcript still changing
- **WHEN** the transcript file changes at least every 3 minutes
- **THEN** the command SHALL NOT say the subagent looks stalled

#### Scenario: Permission rules untouched
- **WHEN** the command flags a stalled subagent
- **THEN** it SHALL NOT edit any settings or permission rule

### Requirement: A skill may carry scripts and packages
A skill folder MAY hold scripts, a `lib/` folder, a `references/` folder and a `package.json` with a `package-lock.json` beside it, in addition to its `SKILL.md`. The docs check SHALL fail and name the skill when a `package.json` has no `package-lock.json`, and when a script of the skill imports a path outside the skill's folder.

#### Scenario: Skill with scripts passes the check
- **WHEN** a skill holds `SKILL.md`, scripts and `lib/` that import only inside the folder
- **THEN** the docs check passes for that skill

#### Scenario: Package file without a lock file
- **WHEN** a skill has a `package.json` and no `package-lock.json`
- **THEN** the docs check fails and names the skill

#### Scenario: Script imports outside the skill
- **WHEN** a script of a skill imports a path that resolves outside the skill's folder
- **THEN** the docs check fails and names the file

### Requirement: Installer installs a skill's packages
When the installer installs or replaces a skill that has a `package.json`, it SHALL run `npm ci` in that skill's destination folder after copying its files, and SHALL NOT run it for a skill reported as up to date. A switch SHALL skip the step and print the folder and the command instead. When `npm` is missing or `npm ci` fails, the skill's files SHALL stay installed, the installer SHALL print the folder and the command to run, continue with the other items and end with a non-zero exit code.

#### Scenario: Packages installed with the skill
- **WHEN** a skill with a `package.json` is installed and `npm` is available
- **THEN** `npm ci` runs in the destination folder and the skill's packages are present afterwards

#### Scenario: Up-to-date skill is not touched
- **WHEN** the installer runs and the skill is already up to date
- **THEN** no `npm ci` runs

#### Scenario: Step skipped by the switch
- **WHEN** the installer is run with the switch that skips packages
- **THEN** it runs no package manager and prints the destination folder and `npm ci`

#### Scenario: npm is missing or fails
- **WHEN** `npm` is not found or `npm ci` fails
- **THEN** the skill's files stay installed, the folder and command are printed, the other items are still installed and the exit code is non-zero

### Requirement: Apply orchestrator command takes a slice
The toolkit SHALL include a command `jois-code:apply`, the single file `toolkit/commands/jois-code/apply.md`, that applies a slice written by `jois-story-plan` by handing its tasks to `task-applier` one group at a time. It SHALL accept the slice as `slice <backlog>/<slice>`, `<backlog>/<slice>`, `<backlog> <slice>` with or without the word `slice`, a slice name alone, a backlog name alone, or no argument. When the argument does not name exactly one slice it SHALL ask the user and SHALL NOT dispatch anything until the user answers. An OpenSpec change is applied with `/opsx:apply`, not with this command.

#### Scenario: Slice named
- **WHEN** the user types `/jois-code:apply slice accounts/sign-in`
- **THEN** the command SHALL announce the slice `sign-in` of the backlog `accounts` and work on that slice only

#### Scenario: Backlog and slice without the prefix
- **WHEN** the user types `/jois-code:apply accounts/sign-in`, `/jois-code:apply accounts sign-in` or `/jois-code:apply slice accounts sign-in`
- **THEN** the command SHALL announce the slice `sign-in` of the backlog `accounts` and work on that slice only

#### Scenario: Slice name found in one backlog
- **WHEN** the user types `/jois-code:apply sign-in` and only the backlog `accounts` has a slice of that name
- **THEN** the command SHALL say it picked the slice `sign-in` of the backlog `accounts` and work on it

#### Scenario: Slice name found in several backlogs
- **WHEN** the user types `/jois-code:apply sign-in` and two backlogs have a slice of that name
- **THEN** the command SHALL ask which backlog with AskUserQuestion and SHALL NOT dispatch anything until the user answers

#### Scenario: Any other argument
- **WHEN** the user types `/jois-code:apply accounts`, `/jois-code:apply slice` or `/jois-code:apply` with no argument
- **THEN** the command SHALL ask which slice with AskUserQuestion, listing the slices with at least one unticked task, let the user type any other slice, and SHALL NOT dispatch anything until the user answers

#### Scenario: Name that matches nothing
- **WHEN** the user types a name that is neither a backlog nor a slice
- **THEN** the command SHALL say nothing matched, ask which slice as when no argument was given, and SHALL NOT dispatch anything

#### Scenario: Copy of the slice in another worktree
- **WHEN** the user types `/jois-code:apply sign-in` and the slice exists in the project and in a worktree under `.trees/`
- **THEN** the command SHALL use the project's own slice and SHALL NOT ask about the copy

#### Scenario: Data folder outside the project
- **WHEN** the user types `/jois-code:apply accounts` and the data folder that `planner.config.yaml` names is outside the project
- **THEN** the command SHALL still list the slices of `accounts` with an unticked task, read through the plan skill's slice reader, and ask which one

#### Scenario: Full form printed at the end
- **WHEN** the command finishes with no task left unticked
- **THEN** the last line of its final reply SHALL be the command of the next stage with the real names, `/jois-code:archive slice <backlog>/<slice>` or, when the slice's `validation.md` does not say `Validated: yes` at the current commit, `/jois-code:validate slice <backlog>/<slice>`, and the command SHALL NOT print its own command

#### Scenario: No command line during the run or at an early stop
- **WHEN** the command finishes a group, asks a question, waits for an agent, or stops before the slice is built
- **THEN** the command SHALL NOT print any slash command line, and a reply after the run has ended SHALL NOT print one either

#### Scenario: Slice has no tasks
- **WHEN** the slice's `tasks.md` has no task line
- **THEN** the command SHALL say the slice has no tasks, point to `jois-story-plan` and stop, and SHALL NOT say the slice is built

### Requirement: Apply orchestrator reads the slice and checks it is current
The `jois-code:apply` command SHALL read the slice's `tasks.md` and `UC-<slice>.md`, and SHALL run `read-diagrams.mjs` of the installed `jois-story-plan` skill with `--slice <slice>` before it dispatches anything. It SHALL stop and dispatch nothing when the output says `STALE`, has a `changed:`, `missing:`, `new:` or `ambiguous:` line, or fails, and SHALL say the slice must be redrawn with `jois-story-plan`. When no group has an unticked task it SHALL say the slice is built and name the next stage, and SHALL NOT suggest `/opsx:archive`.

#### Scenario: Slice read first
- **WHEN** the slice's files exist and the plan skill is installed
- **THEN** the command SHALL read `tasks.md` and `UC-<slice>.md` and run the currency check before the first dispatch

#### Scenario: Slice is stale
- **WHEN** the currency check prints `STALE` or a `changed:` line
- **THEN** the command SHALL dispatch nothing, name each story by its title and say the slice must be redrawn

#### Scenario: Plan skill not installed
- **WHEN** `read-diagrams.mjs` is in neither `~/.claude/skills/jois-story-plan/` nor the project's `.claude/skills/jois-story-plan/`
- **THEN** the command SHALL say so, name `Install-Toolkit.ps1` and stop

#### Scenario: Slice already built
- **WHEN** no group has an unticked task
- **THEN** the command SHALL say the slice is built, name the next stage and stop

### Requirement: Apply reviews the slice before the test task
The `jois-code:apply` command SHALL run `jois-code:review` once, after every task of the last group except the test task is done and committed, and before the test task runs. It SHALL pass `slice <backlog>/<slice>`. Its `allowed-tools` SHALL include `Skill`. The static findings of the review and each `not met` verdict of validate SHALL count as failures and SHALL run the existing fix loop, with a fresh `task-applier` dispatch per round, the fix committed as its own `fix` commit, and the review run again after each round. A finding the review reports as a suggestion SHALL be listed in the report and SHALL NOT run the fix loop. The loop SHALL stop and ask the user in the cases the existing fix loop already names. The test task SHALL NOT start while a failure of the review is unexplained or unfixed. The command SHALL NOT pass `--fix` or `--comment` to the review.

#### Scenario: Review comes before the tests
- **WHEN** every non-test task of the last group is done
- **THEN** apply commits that work, runs the review, and dispatches `test-runner` only after the review has no failure left

#### Scenario: A finding is fixed before testing
- **WHEN** the static check finds a correctness bug in the diff
- **THEN** apply dispatches `task-applier` with the finding, commits the fix, runs the review again, and starts the test task only when it is clean

#### Scenario: Both parts of the review count
- **WHEN** the review reports a static finding and a `not met` behavioural verdict
- **THEN** apply SHALL treat both as failures and SHALL NOT merge them into one status

#### Scenario: A failure stays unexplained
- **WHEN** a second fix round ends with a review failure still unexplained
- **THEN** apply stops, shows the failure and asks the user, and does not run the test task

#### Scenario: Review command not installed
- **WHEN** `jois-code/review.md` or its agents are not installed
- **THEN** apply says the review was not run and why, names `Install-Toolkit.ps1`, and does not count the review as passed

### Requirement: Apply guidance hands groups to the task agents
The guidance that `jois-init:opsx` writes under `operations.apply.guidance` of `openspec/config.yaml` SHALL tell the session applying an OpenSpec change to hand each group of tasks, in file order, to `task-applier` instead of implementing the tasks itself, and to hand the final test task to `test-runner` and judge it by exit codes. It SHALL say that the agents commit nothing and that the session records each task's result and ticks the box. Each entry SHALL stay one line, inside the managed markers.

#### Scenario: Change applied with the guidance
- **WHEN** a session runs `/opsx:apply` in a project whose `config.yaml` holds the block
- **THEN** the guidance SHALL tell it to dispatch each group to `task-applier` and the test task to `test-runner`

#### Scenario: Agents missing
- **WHEN** `task-applier` or `test-runner` is not installed
- **THEN** the guidance SHALL tell the session to say so, name `Install-Toolkit.ps1` and not copy the agent itself

#### Scenario: Re-run replaces the block
- **WHEN** `/jois-init:opsx` runs again
- **THEN** it SHALL replace the block in place and SHALL NOT add a second copy

### Requirement: Apply guidance states when a concern is committed without asking
The apply guidance SHALL state when the session commits a finished concern without a confirmation word: its tasks are done, nothing foreign is staged or edited, no test runs between groups because the test task is the only gate, a protected branch gets a feature branch first, and nothing is pushed. It SHALL NOT restate the rest of the `jois-git-commit-hygiene` rule.

#### Scenario: Commit without a word
- **WHEN** a group of a change is done on branch `feat/x` and only its own files changed
- **THEN** the guidance SHALL permit the session to stage by explicit path and commit it without asking for a word, and SHALL say no test has to run first

#### Scenario: Protected branch
- **WHEN** the branch is `main`, `master` or a detached HEAD
- **THEN** the guidance SHALL send the session to the commit rule, which creates a feature branch before the commit, and SHALL NOT ask for a word

#### Scenario: Foreign changes present
- **WHEN** a file outside the concern's own files is staged or edited
- **THEN** the guidance SHALL tell the session to commit nothing and say which file

#### Scenario: No push
- **WHEN** the last group is committed
- **THEN** the guidance SHALL tell the session not to push

### Requirement: Old agent files are removed by hand
The installer SHALL NOT delete `opsx-task-applier.md` or `opsx-test-runner.md` from `~/.claude/agents/` or a project's `.claude/agents/`. The wiki page on installing the toolkit SHALL tell a user who has them to remove them by hand after installing `task-applier.md` and `test-runner.md`.

#### Scenario: Old files present at install
- **WHEN** the installer runs on a machine that has `opsx-task-applier.md`
- **THEN** it SHALL install `task-applier.md` and SHALL leave `opsx-task-applier.md` untouched

#### Scenario: Docs name the cleanup
- **WHEN** the install page is read
- **THEN** it SHALL name both old file names and say to delete them by hand

### Requirement: Apply treats review.md as a working file
The `jois-code:apply` command SHALL say in its command file that `review.md` is a working file that `/jois-code:archive` copies into `ARCHIVED.md` and then removes. It SHALL NOT read a `review.md` back except to replace it. Apply SHALL NOT stage `review.md`.

#### Scenario: Review recorded
- **WHEN** apply writes `review.md` at the end of its review step
- **THEN** the file is written into the slice folder and is not staged

### Requirement: Apply commits a tracked tasks.md with each group
When git tracks the slice's `tasks.md`, the `jois-code:apply` command SHALL stage `tasks.md` by explicit path with each group's commit, so the ticked boxes travel with the code they describe. When `tasks.md` is not tracked, apply SHALL NOT stage it.

#### Scenario: Tracked task list
- **WHEN** `git ls-files` lists the slice's `tasks.md` and a group finishes
- **THEN** the group's commit holds the group's files and the ticked `tasks.md`

#### Scenario: Untracked task list
- **WHEN** `git ls-files` does not list the slice's `tasks.md`
- **THEN** the group's commit holds only the group's files

### Requirement: PR commands read the archive record
When `/jois-git:write-pr` or `/jois-git:update-pr` finds a slice of the branch whose folder holds `ARCHIVED.md` and no `validation.md` or `review.md`, it SHALL take the validation and review evidence from the summary in `ARCHIVED.md`, follow its link to the wiki for known, not fixed lines when the lines were moved there, and SHALL tag the source `ARCHIVED.md`. A current `validation.md` or `review.md` SHALL still come first.

#### Scenario: Slice reduced before the PR
- **WHEN** the branch's slice was archived and reduced, and the user runs `/jois-git:write-pr`
- **THEN** the test section shows the claim counts and tested commit from `ARCHIVED.md`, with `ARCHIVED.md` as the source

#### Scenario: Result files still present
- **WHEN** the slice folder holds a current `validation.md` and an `ARCHIVED.md`
- **THEN** the PR command reads `validation.md` as before

### Requirement: Task agent builds against the task's artboards
When a task in the brief carries a `Design` line, the agent SHALL read each artboard before it writes any code for that task: the saved copy the brief names for it, with `Read`, or, only when the brief names no copy, the link, with the `Artifact` tool or, in a session that has no tool of that name, with `mcp__claude-artifacts__read_file`. It SHALL build the screen's layout, copy and behaviour to match, reusing the artboard's markup where it fits the project's code or translating it into the project's own components. Its report SHALL name the artboards it read per task and whether each came from a copy or a link. A file that a read saves SHALL go under `.scratch/`, and the agent SHALL NOT commit or place an artboard file, or a screenshot of one, in the repo.

#### Scenario: Task with a design line
- **WHEN** a task's `Design` line names a desktop and a mobile artboard and the brief names a copy of each
- **THEN** the agent reads both copies before editing, opens no link, builds to match them, and its report names both as read from a copy

#### Scenario: No copy named
- **WHEN** the brief names no copy for an artboard of a task's `Design` line
- **THEN** the agent opens that artboard's link with the `Artifact` tool, or with `mcp__claude-artifacts__read_file` in a session that has no tool of that name, as before

#### Scenario: Artboard cannot be opened
- **WHEN** a copy cannot be read, or an artboard link with no copy fails to open, or the session has neither read tool
- **THEN** the agent writes no code for that task and ends its report with `blocked:` naming the copy or link and the error

#### Scenario: Artboard and task disagree
- **WHEN** an artboard shows a behaviour that the task's criterion does not describe
- **THEN** the agent stops and reports `blocked:` naming the artboard and the difference, and does not choose one itself

#### Scenario: Markup adapted into a component
- **WHEN** the agent builds a screen by adapting an artboard's markup into a component of the project
- **THEN** the component is ordinary code of the change, and no artboard file appears in `git status`

### Requirement: Apply carries the design lines into the brief
`/jois-code:apply` SHALL copy each task's `Design` line into the brief unchanged with the rest of the task, and SHALL NOT drop, shorten or paraphrase it. For each artboard of the line that the slice read script reports a copy for, apply SHALL add the copy's path beside the line, so the agent reads the copy and not the live canvas.

#### Scenario: Group with screen tasks
- **WHEN** apply dispatches a group whose tasks carry `Design` lines
- **THEN** each task in the brief holds its `Design` line exactly as `tasks.md` holds it

#### Scenario: Copies added to the brief
- **WHEN** the read script reports a copy for each artboard of a task's `Design` line
- **THEN** the brief gives that task the path of each copy next to its `Design` line

#### Scenario: Artboard with no copy
- **WHEN** the read script reports `no copy` for an artboard of a task's `Design` line
- **THEN** the brief gives that artboard its link only, as before

### Requirement: PR commands read related issues from the slices
`jois-git:write-pr` and `jois-git:update-pr` SHALL take related issues from the `issues` lists in `source.json` of the slices they find on the branch, in addition to `#<n>` and ticket references in commit messages and the branch name. They SHALL read the files only and SHALL make no call to the issue tracker for this.

#### Scenario: Issue from a slice
- **WHEN** a slice on the branch has a story whose `issues` holds the URL of issue 42 in the PR's own repository
- **THEN** the Related Issues section names issue 42

#### Scenario: No issues anywhere
- **WHEN** no slice on the branch has `issues` and no commit or branch name references an issue
- **THEN** the Related Issues section is omitted, as before

#### Scenario: Reduced slice
- **WHEN** a slice on the branch holds only `ARCHIVED.md` and `source.json`
- **THEN** its `source.json` is read for issues like that of a full slice

### Requirement: An issue is closed only when all its stories are built
A PR SHALL write `Closes #<n>` for an issue of its own repository only when every story in the data folder whose Notes carry `Source issue: <url>` for it is in a slice on the branch or in an archived slice. Otherwise it SHALL write `Refs #<n>`, and the presentation SHALL name the stories from that issue that are not built yet. An issue of another repository SHALL get `Refs <url>`. The keywords SHALL be the same on GitHub and GitLab.

#### Scenario: Every story built
- **WHEN** issue 42 became two stories and both are in the slice on the branch
- **THEN** the body says `Closes #42`

#### Scenario: One story still to build
- **WHEN** issue 42 became three stories and only two are in slices on the branch or archived
- **THEN** the body says `Refs #42` and the presentation names the third story by Title

#### Scenario: Earlier PR built part of it
- **WHEN** one story from issue 42 is in an archived slice and the other is in the slice on the branch
- **THEN** the body says `Closes #42`

#### Scenario: Issue in another repository
- **WHEN** a story's `issues` holds an issue URL of a repository other than `origin`'s
- **THEN** the body says `Refs <url>` and never `Closes`

#### Scenario: Commit says Closes
- **WHEN** a commit message says `Closes #42` and the slice rule would give `Refs #42`
- **THEN** the body keeps `Closes #42` from the commit, and the presentation warns that stories from issue 42 are not built yet and names them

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

### Requirement: PR body carries the run's decisions
When a slice of the branch has decisions, read from `decisions.md` or, for a reduced slice, from `ARCHIVED.md`, `/jois-git:write-pr` and `/jois-git:update-pr` SHALL add a "Decisions made without review" subsection to the PR body, with one bullet per entry naming the stage, the choice and the reason. A branch whose slices have none SHALL get no such subsection.

#### Scenario: Run made choices
- **WHEN** the branch's reduced slice has two decisions from archive in `ARCHIVED.md`
- **THEN** the PR body has the subsection with those two entries

#### Scenario: No decisions
- **WHEN** no slice of the branch has any
- **THEN** the PR body has no "Decisions made without review" subsection

### Requirement: PR body states the slice's scope
For each slice of the branch, the PR body SHALL have a "Scope" subsection listing each story by Title with its acceptance criteria ids as in scope, and as out of scope the open questions and the non-functional and security rules that no task's `Verify:` line names. It SHALL read them from `UC-<slice>.md` when present and from `ARCHIVED.md` otherwise.

#### Scenario: Slice with an uncovered rule
- **WHEN** the slice has two stories and one security rule that no `Verify:` line names
- **THEN** the Scope subsection lists both stories with their AC ids as in scope and that rule as out of scope

#### Scenario: Reduced slice
- **WHEN** the slice folder is reduced and `ARCHIVED.md` holds a scope
- **THEN** the Scope subsection lists the same in and out of scope from it

#### Scenario: Slice reduced before the record held a scope
- **WHEN** `ARCHIVED.md` holds no scope
- **THEN** the subsection lists the story Titles and no out-of-scope list

### Requirement: Apply has a run mode
When `/jois-code:run` starts `/jois-code:apply`, apply SHALL keep uncommitted edits from a stopped run as the starting point without asking, and SHALL record that choice in the slice's `decisions.md`. Every other question and every stop of apply SHALL stay as when the user starts it.

#### Scenario: Earlier edits in run mode
- **WHEN** apply in run mode finds edited files and a pending group
- **THEN** it keeps the edits, dispatches the group, and `decisions.md` names the files and the group

#### Scenario: Started by the user
- **WHEN** the user starts apply and it finds edited files and a pending group
- **THEN** it asks once whether to keep the edits, as before

### Requirement: Apply has a fix mode
Apply SHALL accept a fix mode that reads two inputs and hands them to `task-applier` as one fix group: the `not met` claims of the slice's current `validation.md`, each with its source task and evidence, and the entries of the slice's `review-comments.md` of class bug or quality with the status `open`, each with its comment, evidence and the file and line the comment names. It SHALL take the claims only when `validation.md` is current, and SHALL take the entries whatever the state of `validation.md`. It SHALL review the fix, run the slice's test task once, and commit the fix by the same conditions as a group. After that commit it SHALL set each entry it fixed to `fixed`. It SHALL NOT untick or edit a task line, and SHALL NOT stage `review-comments.md`.

#### Scenario: One claim not met
- **WHEN** apply runs in fix mode and `validation.md` has one `not met` claim from task `T-streaks-reset`
- **THEN** it dispatches one fix group with that claim, its task and its evidence, runs the test task, and commits the fix on a feature branch

#### Scenario: Open review entry
- **WHEN** apply runs in fix mode and `review-comments.md` holds one `open` bug entry and `validation.md` is out of date
- **THEN** it dispatches one fix group with that entry, commits the fix, and sets the entry to `fixed`

#### Scenario: Claim and entry together
- **WHEN** `validation.md` is current with one `not met` claim and the file holds one `open` quality entry
- **THEN** it dispatches one fix group carrying both and sets the entry to `fixed` after the commit

#### Scenario: Nothing to fix
- **WHEN** apply runs in fix mode, `validation.md` has no `not met` claim and no entry is `open`
- **THEN** it dispatches nothing and says there is nothing to fix

#### Scenario: Validation out of date and no entry
- **WHEN** apply runs in fix mode, the tested commit of `validation.md` is not current and no entry is `open`
- **THEN** it dispatches nothing and says to validate first

#### Scenario: Story change and new scope are not fixed
- **WHEN** the file holds only story-change and new-scope entries
- **THEN** apply in fix mode dispatches nothing for them and says so

### Requirement: Update-pr points to land for a stack
The `update-pr` command SHALL keep its restack of the single current branch, and SHALL say, where it offers a restack, that `/jois-git:land` restacks a stack, one PR after each merge. Its front matter SHALL NOT declare `disable-model-invocation: true`, as the PR update command requirement says.

#### Scenario: Flag removed
- **WHEN** the front matter of `update-pr.md` is read
- **THEN** it SHALL NOT carry `disable-model-invocation: true`

#### Scenario: Pointer shown on a restack
- **WHEN** `update-pr` finds that the current PR needs a restack
- **THEN** its presentation SHALL mention `/jois-git:land` for the PRs above it

### Requirement: Triage command
The toolkit SHALL include a command `jois-code:triage`, the single file `toolkit/commands/jois-code/triage.md`, that sorts the comments on the PR of a slice as the `pr-review-triage` spec says. It SHALL declare `disable-model-invocation: true` and SHALL NOT be in the list of commands that another command starts. It SHALL name `review-comments.md` as its file and link to the table of files. The toolkit SHALL NOT ship a skill of the same name.

#### Scenario: Flag kept
- **WHEN** the front matter of `triage.md` is read
- **THEN** it carries `disable-model-invocation: true` and the docs check does not list it as startable by another command

#### Scenario: Names its file
- **WHEN** a reader opens the command file
- **THEN** it names `review-comments.md`, says archive removes it, and links to the table

#### Scenario: Complete when copied by hand
- **WHEN** only `triage.md` is copied to another machine
- **THEN** it holds the host calls, the four classes and the reply rule it needs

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

### Requirement: PR commands find unarchived work on the branch
Before they present anything, `jois-git:write-pr` and `jois-git:update-pr` SHALL look for unarchived work among the OpenSpec changes and story slices of the branch. Built work (every task ticked) that is not archived SHALL count as pending. Both commands SHALL apply the same rules.

#### Scenario: Built OpenSpec change
- **WHEN** the branch's commits touch `openspec/changes/<name>/`, that folder is not under `archive/` and every task in its `tasks.md` is ticked
- **THEN** the change counts as pending

#### Scenario: Built slice with no archive record
- **WHEN** a slice has a validation or review file for a commit on the branch, every task is ticked and it has no `ARCHIVED.md`
- **THEN** the slice counts as pending

#### Scenario: Archive record older than the latest validation or review
- **WHEN** a slice's `ARCHIVED.md` records a tested or reviewed commit that differs from the one in its `validation.md` or `review.md`
- **THEN** the slice counts as pending

#### Scenario: Unticked tasks
- **WHEN** an unarchived change or slice of the branch has an unticked task
- **THEN** the command shows one warning line that names it and asks no question about it

#### Scenario: Nothing to archive
- **WHEN** the branch has no unarchived change or slice
- **THEN** the command goes on with no question and no warning about archiving

### Requirement: PR commands ask before going on with pending work
When work is pending, `jois-git:write-pr` and `jois-git:update-pr` SHALL name it and ask once whether to archive first or go on without archiving. They SHALL NOT refuse the PR, and SHALL NOT archive or skip archiving without an answer.

#### Scenario: User goes on without archiving
- **WHEN** the user chooses to go on
- **THEN** the command continues as before and its presentation shows one warning line that names the work left unarchived

#### Scenario: User archives first
- **WHEN** the user chooses to archive first and every archive stage succeeds and commits
- **THEN** the command starts again from its first step, so the archive commit is among the commits it presents

#### Scenario: Archive does not finish
- **WHEN** an archive stage refuses, fails, is not installed or leaves its files uncommitted
- **THEN** the command says which work and why, pushes and creates nothing, and stops

#### Scenario: Archive does not replace the confirmation word
- **WHEN** archive has run from a PR command
- **THEN** the command still waits for its confirmation word before any push

### Requirement: A result file stays current through commits that change no code
`jois-code` apply, run and archive, and `jois-git` write-pr and update-pr, SHALL count a slice's `validation.md` or `review.md` as current when its commit is the newest one, or an ancestor of it with later changes only under `wiki/`, in the root `CLAUDE.md`, in that slice's own `ARCHIVED.md`, `source.json` or `tasks.md`, or deletions of its working files and `designs/` copies. Both folders of the slice SHALL count alike.

#### Scenario: Only the ticks were committed
- **WHEN** the only commit after the tested and reviewed commit changes the slice's tracked `tasks.md`
- **THEN** run does not validate again, archive asks no review question, and write-pr lists both records

#### Scenario: Code changed
- **WHEN** a later commit changes a source file as well as the slice's `tasks.md`
- **THEN** the records are out of date and the command names the source file

#### Scenario: Another task list changed
- **WHEN** a later commit changes the `tasks.md` of another slice or of an OpenSpec change
- **THEN** the records are out of date

#### Scenario: Archive deleted tracked plan files
- **WHEN** archive's commit deletes the slice's tracked `UC-<slice>.md` and `designs/` copies
- **THEN** the tested commit in `ARCHIVED.md` is still current

#### Scenario: Archive moved the slice
- **WHEN** archive's commit moves the slice from `slices/<slice>/` to `slices/archived/<slice>/`
- **THEN** the tested commit in `ARCHIVED.md` is still current and the PR stage goes on

### Requirement: A failed update restack leaves the branch as it was
On a rebase conflict the update command SHALL abort the rebase, leave the branch as it was and report the conflict. It SHALL NOT delete the old base branch.

#### Scenario: Conflict during the rebase
- **WHEN** the rebase of `feat/b` stops on a conflict
- **THEN** `feat/b` SHALL be at the commit it had before, and nothing SHALL be retargeted or pushed

#### Scenario: Old base branch is kept
- **WHEN** a restack from `feat/a` succeeds
- **THEN** `feat/a` SHALL still exist on the remote

### Requirement: A PR closed by its deleted base is not reopened
If the host already closed the PR because its base branch was deleted, the update command SHALL say that the PR cannot be reopened and tell the user to use `/jois-git:write-pr`.

#### Scenario: Host closed the PR
- **WHEN** the current branch's PR was closed when its base branch was deleted
- **THEN** the command SHALL say that it cannot be reopened, change nothing and name `/jois-git:write-pr`

### Requirement: Update-pr finds the old base by the rules of land
The update command SHALL find the old base by the same rules as `/jois-git:land`, and SHALL stop and ask when they give no certain answer. The two commands SHALL carry identical text for these rules, and `toolkit/check_toolkit.py` SHALL fail when the texts differ. When a restack is offered, the PR's commits and size SHALL be counted from the old base.

#### Scenario: Base PR was restacked before it merged
- **WHEN** the current branch holds its base PR's commits from before that PR was restacked and merged
- **THEN** the presentation SHALL list only the current PR's own commits and name the old base it will use

#### Scenario: No old base found
- **WHEN** the rules find no old base
- **THEN** the command SHALL offer no restack, change nothing and ask the user for the last commit of the merged PR

#### Scenario: Copies differ
- **WHEN** the old-base rules in `update-pr.md` and `land.md` differ
- **THEN** `python toolkit/check_toolkit.py` SHALL report it and fail

### Requirement: A result file survives an unchanged rebase
When a slice's recorded commit is not on the branch, `write-pr`, `update-pr` and `/jois-code:run` SHALL look for its copy: the one commit of the branch with the same author email, author date and subject. They SHALL use the copy in place of the recorded commit only when the commits up to and including it are unchanged. The PR body SHALL name the recorded commit and say that the validation ran before the rebase.

#### Scenario: Validated, then rebased
- **WHEN** a slice was validated at a commit, archived, and the branch was then rebased with no commit changed
- **THEN** the PR body holds the claim counts and the recorded commit, and says that the validation ran before the rebase

#### Scenario: Amended with other code
- **WHEN** the recorded commit was amended with a code change, so its author date and subject are the same
- **THEN** the record is out of date and gives no bullet

#### Scenario: No copy or several
- **WHEN** no commit of the branch matches, or more than one does
- **THEN** the record is treated as not on this branch, as before

### Requirement: Missing tests are run without asking
When a group has no usable verification, or the command rebased the branch, the skill SHALL run the documented test command of each directory the group's diff changes, before it presents any PR and without asking. A command SHALL qualify only when a document states it and every path in it exists, with no flags added. It SHALL run on the checked-out branch tip including uncommitted changes, and SHALL become a `chat` bullet with only the outcome and counts its output shows.

#### Scenario: Group with no verification
- **WHEN** a group changes files under `web/`, no source records its verification, and `CLAUDE.md` states `cd web; npm test`
- **THEN** the skill SHALL run that command without a question and SHALL add a `chat` bullet with the outcome and counts shown

#### Scenario: Several groups
- **WHEN** two groups lack verification and each has a documented test command
- **THEN** the skill SHALL run both commands and ask nothing

#### Scenario: Result is still current
- **WHEN** the branch was not rebased and the conversation holds a passing run that covers the group, with no later edit
- **THEN** the skill SHALL use that run and SHALL NOT run the command again

#### Scenario: No documented command
- **WHEN** the diff changes a directory with no documented test command
- **THEN** the skill SHALL run nothing for it and SHALL fall back to asking what the user ran

### Requirement: A run without a pass gives no passing bullet
A failing run SHALL be handled as the `pr-branch-sync` spec says, and the skill SHALL NOT edit code to fix it. An unreadable or timed-out run SHALL be reported to the user and SHALL NOT block the PR. None of these SHALL yield a passing bullet.

#### Scenario: Tests fail
- **WHEN** a run fails
- **THEN** the skill SHALL show the failure, SHALL NOT edit code to fix it, SHALL NOT write a passing bullet, and SHALL present the PR only when the user says to go on

#### Scenario: Timed out
- **WHEN** a run is cut off by the shell timeout before it ends
- **THEN** the skill SHALL treat it as having no result and SHALL tell the user

#### Scenario: Long test suite
- **WHEN** a run lasts longer than the shell's longest timeout and goes on in the background
- **THEN** the skill SHALL wait for it to end and SHALL use its result, and SHALL present no PR before that

### Requirement: A conversation run counts only for what it covers
A command run in the conversation SHALL yield a bullet for a group only when it covers a directory the group's diff changes, and SHALL state only the outcome and counts the output shows. It SHALL NOT be used when a later edit in the conversation touched a file in the group's diff, when the branch was rebased after it, or when it failed; the skill SHALL name such a run to the user instead. A new session or a summarized history SHALL contribute nothing.

#### Scenario: Branch rebased after the run
- **WHEN** tests passed in the conversation and the command then rebased the branch
- **THEN** that earlier run SHALL NOT yield a bullet

### Requirement: A group left without verification is asked about once
When a group that needs tests still has no source after the documented tests ran, the skill SHALL ask the user once, covering every such group, what they ran and saw, before it presents any PR. It SHALL turn the answer into bullets and SHALL NOT add results the user did not give. When the user has none, it SHALL write that none were recorded.

#### Scenario: Two groups with no documented command
- **WHEN** no document states a test command for either of two groups that lack verification
- **THEN** the skill SHALL ask one question that names both groups

### Requirement: A group that needs no tests has no verification
A group that needs no tests SHALL NOT get a test run, SHALL NOT be asked what the user ran and saw, and SHALL NOT have an Author Verification subsection.

#### Scenario: Documentation group
- **WHEN** a group changes only documentation
- **THEN** no test runs for it, no question names it and its body has no Author Verification subsection

### Requirement: Update-pr pushes plainly except after a rebase
The update command SHALL use a plain `git push`, except that a restack or a rebased branch the user confirmed SHALL push with `--force-with-lease`. It SHALL NOT use `--force` and SHALL NOT rename the branch.

#### Scenario: Only new commits
- **WHEN** the branch gained a commit and was neither restacked nor rebased
- **THEN** the command SHALL push with a plain `git push`

#### Scenario: Rebased branch
- **WHEN** the branch was rebased and the user typed the word
- **THEN** the command SHALL push with `--force-with-lease`

### Requirement: Update-pr passes the body from a file
The update command SHALL pass the body from a file outside the repository, never inline in the shell command text: to `gh pr edit` with `--body-file`, or to `glab mr update` with `--description-file`.

#### Scenario: Body from a file
- **WHEN** the user confirmed a refreshed body on GitHub
- **THEN** the command SHALL run `gh pr edit` with `--body-file` and a path outside the repository

### Requirement: PR command descriptions name both hosts
The description of `jois-git:write-pr`, `jois-git:update-pr` and `jois-git:land` SHALL say that the command works on GitHub PRs and on GitLab merge requests, because the description is what Claude and the user read before the command is opened.

#### Scenario: Description of write-pr
- **WHEN** a session lists `jois-git:write-pr`
- **THEN** its description names GitHub pull requests and GitLab merge requests

#### Scenario: Descriptions of update-pr and land
- **WHEN** the user reads the description of `jois-git:update-pr` or `jois-git:land`
- **THEN** it names GitHub PRs and GitLab merge requests

#### Scenario: A host is dropped
- **WHEN** an edit removes GitHub or GitLab from one of the three descriptions
- **THEN** the toolkit's tests fail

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
