# Spec Delta

## ADDED Requirements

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
