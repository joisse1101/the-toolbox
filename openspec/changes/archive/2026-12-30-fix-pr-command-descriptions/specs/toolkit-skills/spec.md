# Spec Delta

## ADDED Requirements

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
