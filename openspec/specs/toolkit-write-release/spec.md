# toolkit-write-release Specification

## Purpose

Defines `/jois-git:write-release`, the manual-only command that drafts release notes from the merged PRs since the last release in one fixed layout and publishes the release on GitHub or GitLab with the host's CLI after the user confirms.

## Requirements

### Requirement: Manual-only single-file command
The toolkit SHALL include the command `/jois-git:write-release`, the single file
`toolkit/commands/jois-git/write-release.md`. It SHALL declare `disable-model-invocation: true` and SHALL
carry its layout and rules inside the file, so it is complete when copied by hand.

#### Scenario: Not offered to the model
- **WHEN** a session lists its available skills and commands
- **THEN** `write-release` SHALL NOT appear in the context and SHALL run only when the user invokes it by name

### Requirement: Host detection from the remote
The command SHALL read the URL of the `origin` remote and choose the CLI from it: `gh` for `github.com`,
`glab` for a host whose name contains `gitlab`. For any other host it SHALL stop and name the remote.
When the chosen CLI is missing or not signed in for that host, it SHALL say so and draft nothing.

#### Scenario: GitHub remote
- **WHEN** `origin` is `https://github.com/acme/app.git`
- **THEN** the command SHALL use `gh` and SHALL NOT call `glab`

#### Scenario: Unrecognised host
- **WHEN** `origin` is `https://git.example.com/team/app.git` and `glab` is not signed in for it
- **THEN** the command SHALL name the remote, draft nothing and publish nothing

### Requirement: Baseline from the last release tag
The command SHALL take the baseline from the most recent release tag reachable from the default branch
and list the PRs merged into the default branch after it. When the repository has no tag, it SHALL ask
the user for the start point (a commit or a date) and for the version, and SHALL NOT guess either.

#### Scenario: A tag exists
- **WHEN** the last tag is `v1.2.0` and three PRs merged after it
- **THEN** the command SHALL draft notes from those three PRs and name `v1.2.0` as the previous release

#### Scenario: No tag exists
- **WHEN** the repository has no tag
- **THEN** the command SHALL ask for a start point and a version, and SHALL read no PR before the user answers

#### Scenario: Nothing merged since the baseline
- **WHEN** no PR merged after the baseline
- **THEN** the command SHALL say there is nothing to release and SHALL create nothing

### Requirement: Version suggestion
The command SHALL suggest the next version from the Conventional Commit types since the baseline: a
`feat` gives a minor bump, only `fix` gives a patch bump, and a `!` after a type or a `BREAKING CHANGE`
footer gives a major bump. It SHALL show the reason and the user SHALL confirm or change the version
before the draft is final.

#### Scenario: Feature and fix
- **WHEN** the commits since `v1.1.0` include one `feat` and two `fix` and no breaking marker
- **THEN** the command SHALL suggest `v1.2.0` and say a new feature caused the minor bump

#### Scenario: Breaking marker
- **WHEN** one commit subject is `feat(api)!: drop the v1 route`
- **THEN** the command SHALL suggest a major bump and name that commit

### Requirement: Entries come from merged PRs
The command SHALL write each entry from a merged PR's title and body, and use the PR's Type of Change
boxes to choose the section. A commit on the default branch that belongs to no PR SHALL be listed from
its subject. It SHALL NOT invent an entry that no PR or commit supports.

#### Scenario: Feature PR
- **WHEN** a merged PR has the New feature box ticked
- **THEN** its entry SHALL go under New features

#### Scenario: Direct commit
- **WHEN** a commit on the default branch has no PR
- **THEN** the command SHALL write its entry from the commit subject and say so in the presentation

### Requirement: Fixed notes layout
The notes SHALL open with a header block of the version, the date, the status, the audience and a link
to the previous release, then the sections Summary, New features, Improvements, Bug fixes, Breaking
changes, Migration steps, Deprecations and Known issues, in that order. A link to the previous release
SHALL be given when one exists, and `Previous: none` otherwise.

#### Scenario: Section order
- **WHEN** the command shows a draft
- **THEN** the eight sections SHALL appear in the fixed order with the header block above them

#### Scenario: First release
- **WHEN** the repository has no earlier release
- **THEN** the header block SHALL read `Previous: none`

### Requirement: Empty sections and breaking changes
A section with no entries SHALL read "None in this release", or "None required" for Migration steps.
A change that breaks existing behavior SHALL always be listed under Breaking changes, whether a commit
marks it with `!` or `BREAKING CHANGE`, a PR ticks Breaking change, or the command judges it so. An
empty section SHALL NOT be padded with entries that do not break anything.

#### Scenario: No breaking changes
- **WHEN** no commit or PR marks a breaking change and none is judged breaking
- **THEN** the Breaking changes section SHALL read "None in this release"

#### Scenario: Marked breaking change
- **WHEN** a merged PR ticks the Breaking change box
- **THEN** that change SHALL appear under Breaking changes

### Requirement: Entry style
Each entry SHALL be one line in the past tense and SHALL carry an audience tag of customer, developer
or both, except entries under Bug fixes, which carry none. A New features entry SHALL start with a bold
feature name and SHALL end with a link to the wiki page when a PR of that entry changed a page under
`wiki/`.

#### Scenario: Feature with a wiki change
- **WHEN** a feature PR also changed `wiki/toolkit/Command-Details.md`
- **THEN** its entry SHALL start with a bold name, carry an audience tag and end with a link to that page

### Requirement: Unverified statements are marked
While drafting, the command SHALL mark each statement that rests on a guess rather than on a PR, a
commit or a command it ran. The presentation SHALL list every marked statement by section and give the
reason it is unchecked. The marks SHALL be removed from the published notes.

#### Scenario: Guessed migration step
- **WHEN** a Migration steps entry is inferred from the diff and no source records the result
- **THEN** the presentation SHALL list it as unchecked with that reason and the published body SHALL carry no mark

### Requirement: Publishing is gated on Breaking changes and Migration steps
The command SHALL NOT publish while the Breaking changes or the Migration steps section rests on an
unchecked statement, until the user confirms the statement or has tested it. An unchecked statement in
any other section SHALL be shown in the presentation and SHALL NOT block publishing.

#### Scenario: Unchecked breaking-change claim
- **WHEN** Breaking changes reads "None in this release" but that rests on an unchecked statement
- **THEN** the command SHALL name the statement, ask the user to confirm or test it, and SHALL NOT accept the confirmation word until then

#### Scenario: Unchecked statement elsewhere
- **WHEN** only a Bug fixes entry is unchecked
- **THEN** the command SHALL list it in the presentation and SHALL accept the confirmation word

### Requirement: Confirmation before publishing
The command SHALL show the tag, the target branch, the title, the full notes and every unchecked
statement, then name a confirmation word and end its turn. It SHALL create the tag and the release only
after the user types that word in reply to the most recent presentation. "Yes" and "looks good" SHALL
NOT count, and a change request SHALL be followed by a new presentation and a new word.

#### Scenario: Word typed
- **WHEN** the user types the word named in the latest presentation
- **THEN** the command SHALL create the release

#### Scenario: Approval without the word
- **WHEN** the user replies "looks good"
- **THEN** the command SHALL create nothing and name the word again

### Requirement: Publishing call and its limits
The command SHALL create the tag on the default branch and the release in one host call, passing the
notes from a file and never inline in a shell command, and SHALL NOT mark the release a pre-release or
a draft unless the user asks. It SHALL stop and create nothing when the tag already exists. It SHALL
NOT delete a release or a tag, edit an existing release or push with `--force`, and a hook SHALL block
those calls.

#### Scenario: Tag already exists
- **WHEN** the chosen tag name already exists on the remote
- **THEN** the command SHALL say so, create nothing and ask for another version

#### Scenario: Delete attempted
- **WHEN** a session running the command tries `gh release delete v1.2.0` or `git push origin --delete v1.2.0`
- **THEN** the hook SHALL refuse the call with a message

### Requirement: Drafts stay local and clean
The command SHALL write the notes file under `.scratch/` with the file-writing tool and delete it after
publishing, and SHALL commit nothing. It SHALL scan the draft for a secret or credential and, on a
match, name the match's section and publish nothing until it is removed.

#### Scenario: Credential in a PR body
- **WHEN** a merged PR body quoted a token and the draft would repeat it
- **THEN** the command SHALL block publishing and name the section, without repeating the value

#### Scenario: After publishing
- **WHEN** the release is created
- **THEN** the notes file under `.scratch/` SHALL be gone and `git status` SHALL show no change from the command
