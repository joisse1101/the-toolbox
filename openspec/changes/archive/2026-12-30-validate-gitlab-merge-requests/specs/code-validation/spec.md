# Spec Delta

## ADDED Requirements

### Requirement: The PR form reads the host first
In the PR form, validate SHALL read the host of the `origin` remote before any call to a hosting CLI, and SHALL pick GitHub or GitLab by the rules of `jois-git:write-pr`. On any other host, with no `origin`, or when the GitLab CLI is missing, it SHALL say so, test nothing and install nothing. The slice form and the change form SHALL NOT need a host.

#### Scenario: GitHub project
- **WHEN** `origin` is on `github.com` and the user runs `/jois-code:validate 123`
- **THEN** validate reads PR 123 with `gh` and never calls `glab`

#### Scenario: GitLab project
- **WHEN** `origin` is `https://gitlab.example.com/group/repo.git` and the user runs `/jois-code:validate 123`
- **THEN** validate reads merge request 123 with `glab` and never calls `gh`

#### Scenario: Self-hosted GitLab without gitlab in its name
- **WHEN** `origin` is on `code.example.com` and `glab auth status --hostname code.example.com` succeeds
- **THEN** validate treats the host as GitLab

#### Scenario: Unknown host
- **WHEN** the host is neither GitHub nor a GitLab server that `glab` is logged in to
- **THEN** validate names the remote and tests nothing

#### Scenario: Slice in a project with no remote
- **WHEN** the user runs the slice form or the change form in a repository with no `origin`
- **THEN** validate runs as before and reads no host

### Requirement: Claims of a GitLab merge request
For a GitLab merge request, validate SHALL build its claims from the description and from the issues that the merge request closes. When it closes no issue, or an issue cannot be read, validate SHALL say so and go on with what it could read.

#### Scenario: Merge request that closes an issue
- **WHEN** merge request 12 closes issue 7
- **THEN** the claims come from the description of merge request 12 and from issue 7, and each names its source

#### Scenario: No closing issue
- **WHEN** the merge request closes no issue
- **THEN** validate says so and builds the claims from the description alone

#### Scenario: Issue in an external tracker
- **WHEN** the merge request closes an issue that `glab` cannot read, such as one in another tracker
- **THEN** validate names the issue, says it was not read, and goes on

### Requirement: A merge request is tested at its head
Validate SHALL fetch the code of a merge request from the head ref that GitLab keeps for it on `origin`, so that a merge request from a fork can be tested too. When the ref cannot be fetched, it SHALL say so and test nothing.

#### Scenario: Merge request from a fork
- **WHEN** the source branch of the merge request is in a fork
- **THEN** validate fetches its head from `origin` and tests that commit in the throwaway checkout

#### Scenario: Head ref is gone
- **WHEN** the merge request was closed or merged long ago and GitLab has deleted its head ref
- **THEN** validate says the code can no longer be fetched and tests nothing

### Requirement: Someone else's merge request needs confirmation
The confirmation before someone else's PR SHALL apply to a GitLab merge request in the same way, with the merge request's author compared with the current user. Until the yes, validate SHALL run only the read-only lookups of the merge request and its issues.

#### Scenario: Foreign merge request
- **WHEN** the author of the merge request is another person, or validate is not sure
- **THEN** validate asks, and fetches, installs and runs nothing until the user says yes

### Requirement: GitLab reports use GitLab's words
On a GitLab host the PR form SHALL call the item a "merge request" and number it `!<n>` in its messages and its report. On GitHub it SHALL keep "PR" and `#<n>`.

#### Scenario: Report on GitLab
- **WHEN** validate has tested merge request 12 on a GitLab host
- **THEN** the report says "merge request" and `!12`

### Requirement: The testing agent calls no hosting CLI
The `code-validator` agent SHALL NOT run `gh` or `glab`, and a hook SHALL block both, also when `glab` is called by its full path or with the `.exe` suffix.

#### Scenario: glab call
- **WHEN** the agent tries `glab mr view 12`
- **THEN** the hook blocks the call

#### Scenario: Full path to glab
- **WHEN** the agent tries `"C:\Program Files\glab\glab.exe" mr view 12`
- **THEN** the hook blocks the call

#### Scenario: Ordinary command
- **WHEN** the agent runs `npm test`
- **THEN** the hook lets it through

## MODIFIED Requirements

### Requirement: Validate changes nothing outside its checkout
Validate SHALL NOT edit the code under test, SHALL NOT commit or push, and SHALL NOT write to GitHub or GitLab. Its only write outside the throwaway checkout SHALL be the result file of a slice run or a change run.

#### Scenario: A failing claim
- **WHEN** a claim is `not met`
- **THEN** validate reports it and leaves the code as it was

#### Scenario: A change run ends
- **WHEN** a change run ends
- **THEN** the only file validate added or changed outside the checkout is `validation.md` in the change's folder, and it is not staged
