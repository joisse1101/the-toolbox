# Spec Delta

## ADDED Requirements

### Requirement: A number is read on the project's host
When the target is a number, review SHALL read the host of the `origin` remote before any call to a hosting CLI, and SHALL pick GitHub or GitLab by the rules of `jois-git:write-pr`. On any other host, with no `origin`, or when the GitLab CLI is missing, it SHALL say so, run no check and install nothing. A branch target SHALL NOT need a host.

#### Scenario: GitHub project
- **WHEN** `origin` is on `github.com` and the user runs `/jois-code:review 123`
- **THEN** review reads PR 123 with `gh` and never calls `glab`

#### Scenario: GitLab project
- **WHEN** `origin` is on a GitLab host and the user runs `/jois-code:review 123`
- **THEN** review announces merge request `!123` as the target, reads it with `glab` and never calls `gh`

#### Scenario: Unknown host
- **WHEN** the host is neither GitHub nor a GitLab server that `glab` is logged in to
- **THEN** review names the remote and runs no check

#### Scenario: Branch in a project with no remote
- **WHEN** the user reviews the current branch in a repository with no `origin`
- **THEN** review runs as before and reads no host

### Requirement: A merge request is reviewed in a throwaway checkout
For a GitLab merge request, review SHALL fetch its head and its target branch from `origin`, and SHALL run the static check and the schema check on the commits the merge request adds. It SHALL read the files in a throwaway checkout under `.scratch/`, remove it at the end, and SHALL NOT switch the user's branch, change its files or run the fetched code. When the head cannot be fetched, it SHALL say so and run no check.

#### Scenario: Static check on a merge request
- **WHEN** the target is merge request `!123`
- **THEN** the built-in `code-review` skill reviews the difference between the target branch and the merge request's head, and the user's branch and files stay as they were

#### Scenario: Merge request changes a schema
- **WHEN** the merge request adds `CREATE TABLE` text
- **THEN** review runs the data-model check on the file as it is in the merge request

#### Scenario: A check fails
- **WHEN** a check of a merge request fails or does not run
- **THEN** review still removes the throwaway checkout

#### Scenario: Head cannot be fetched
- **WHEN** GitLab no longer keeps the head of a closed merge request
- **THEN** review says the code can no longer be fetched and runs no check

### Requirement: Validate tests the merge request
For a GitLab merge request, review SHALL start validate in its PR form for the same number, and SHALL leave validate's confirmation for someone else's merge request to the user.

#### Scenario: Merge request of another person
- **WHEN** the user reviews a merge request that is not their own
- **THEN** validate asks the user before it runs the code, and review does not answer for them

### Requirement: Posting to GitLab is refused
Review SHALL refuse `--comment` on a GitLab merge request before any check runs. It SHALL say that findings can only be printed on GitLab, and how to run the review without the flag. It SHALL write nothing to GitLab.

#### Scenario: Comment on a merge request
- **WHEN** the user runs `/jois-code:review 123 --comment` on a GitLab project
- **THEN** review says that posting to GitLab is not supported, names `/jois-code:review 123`, runs no check and posts nothing

### Requirement: A GitLab review uses GitLab's words
On a GitLab host, review SHALL call the target a "merge request" and number it `!<n>` in its messages and its report. On GitHub it SHALL keep its wording.

#### Scenario: Report on GitLab
- **WHEN** both checks of merge request 12 have ended
- **THEN** the report says "merge request" and `!12`
