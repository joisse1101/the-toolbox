# Spec Delta

## MODIFIED Requirements

### Requirement: Targets of the review
The command `/jois-code:review` SHALL accept a PR number, or no PR number, and SHALL review the current branch against `main` when no PR number is given. For a branch the user MAY name its intent as `slice <backlog>/<slice>` or `change <name>`, never both, and neither together with a PR number. It SHALL announce the resolved target before it runs any check, and SHALL refuse any other argument.

#### Scenario: PR number
- **WHEN** the user runs `/jois-code:review 123`
- **THEN** the command announces PR 123 as the target and reviews that PR

#### Scenario: Current branch
- **WHEN** the user runs `/jois-code:review` on a branch other than `main`
- **THEN** the command announces the current branch against `main` as the target

#### Scenario: On main
- **WHEN** the user runs `/jois-code:review` with no argument on `main`
- **THEN** the command says there is nothing to review against `main` and runs no check

#### Scenario: Branch with a named change
- **WHEN** the user runs `/jois-code:review change add-login` on a branch other than `main`
- **THEN** the command announces the current branch against `main` as the target, with the OpenSpec change `add-login` as its intent

#### Scenario: Two intents
- **WHEN** the user names a change together with a slice or a PR number
- **THEN** the command says only one intent is allowed and runs no check

### Requirement: The behavioural check is validate
The command SHALL run `/jois-code:validate` for the behavioural check. For a PR target it SHALL use the PR form. For a branch target it SHALL use the slice form when the user named a slice and the change form when the user named an OpenSpec change, and SHALL otherwise ask the user for a slice, a change or a PR number and run no behavioural check until the user answers.

#### Scenario: PR target
- **WHEN** the target is PR 123
- **THEN** validate runs in its PR form for PR 123

#### Scenario: Branch with a named slice
- **WHEN** the target is the current branch and the user named `slice iam/login`
- **THEN** validate runs in its slice form for that slice

#### Scenario: Branch with a named change
- **WHEN** the target is the current branch and the user named `change add-login`
- **THEN** validate runs in its change form for that change

#### Scenario: Branch with no intent
- **WHEN** the target is the current branch and the user named no slice, change or PR
- **THEN** the command asks for a slice, a change or a PR number and does not guess, also when the project has exactly one active change

### Requirement: A check that did not run is said so
The report SHALL state, for each of the two checks, whether it ran. It SHALL NOT report a behavioural result that validate did not produce. When validate is not installed, was refused, was declined by the user or could not start, the report SHALL say the behavioural check was not run and why. The static report SHALL still be printed.

#### Scenario: User gives no slice or PR
- **WHEN** the user does not give a slice, a change or a PR number for a branch target
- **THEN** the report holds the static findings and says the behavioural check was not run because no slice, change or PR was given

#### Scenario: Validate not installed
- **WHEN** the validate command or its agents are not installed
- **THEN** the report says so, names `Install-Toolkit.ps1`, and shows no behavioural result

#### Scenario: Change has nothing to test
- **WHEN** validate says the named change has no scenarios or is not ready
- **THEN** the report holds the static findings and gives validate's reason for not testing

### Requirement: The command can be called by another command
The `jois-code:review` command SHALL NOT carry `disable-model-invocation`, so that another command can start it with the Skill tool. Its rules SHALL stay as they are: it never edits the code, never commits or pushes, never passes `--fix`, and runs the behavioural check only when a slice, an OpenSpec change or a PR number is given. A caller SHALL name the slice or the change, so that the command asks no question about the intent.

#### Scenario: Called by apply for an OpenSpec change
- **WHEN** a session or command that applies an OpenSpec change calls review with `change <name>`
- **THEN** review runs the static check and then validate for that change, prints the one report with its two parts, and asks no question about the intent

#### Scenario: Called by apply for a slice
- **WHEN** `jois-code:apply` calls review with `slice <backlog>/<slice>`
- **THEN** review runs the static check and then validate for that slice, and prints the one report with its two parts
