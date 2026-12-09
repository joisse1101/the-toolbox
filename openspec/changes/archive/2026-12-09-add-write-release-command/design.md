# Design

## Context

`/jois-git:write-pr`, `/jois-git:update-pr`, `/jois-git:land` and `/jois-git:write-issue` already share
one shape: read the host from `origin`, never do the irreversible thing before a confirmation word, pass
bodies from a file, and carry a `PreToolUse` hook that refuses the calls the command must never make.
`write-release` follows that shape. See proposal.md for why it exists.

Three facts about this repo shape the design:

- It has no tag and no release, so the baseline cannot be assumed.
- It has no release workflow. The Ledger project's tag push built a zip; here the host's release call
  is the only publishing step.
- Squash merges put the PR number in each commit subject on the default branch, as `(#n)`.

The accepted layout is the v1.1.0 release of another project, read through the Ledger MCP and `gh` (read
only). The command carries the layout inside its own file so it is complete when copied by hand.

## Goals / Non-Goals

**Goals:**
- A release draft that a person can review in one screen, with every guess visible before publishing.
- A hard stop where a wrong guess costs a reader their work: Breaking changes and Migration steps.
- No change to the installer, the checker or any skill.

**Non-Goals:**
- A `CHANGELOG.md` file. The earlier session tried one and the user said the format applies to the release notes only.
- Release assets, build steps, pre-releases and draft releases.
- Editing or deleting a release after it is created.
- Running the software to test a claim. The command only asks the user to confirm or test it.

## Decisions

### Where the entries come from
The range is `git log --first-parent <last-tag>..origin/<base>`, which is exact and needs no search
query. Each `(#n)` in a subject is read with `gh pr view <n> --json title,body,labels`, or the `glab mr
view` twin. A subject with no `(#n)` becomes an entry from the subject and is named in the presentation.

Alternative: `gh pr list --state merged --search "merged:>=<date>"`. Rejected: a date range can miss or
double-count PRs merged near the tag, while the commit range cannot.

### Baseline and version
After `git fetch --tags`, the baseline is `git describe --tags --abbrev=0 --match "v[0-9]*" origin/<base>`.
With no match the command asks for a start point and a version in one question, and reads no PR before
the answer. The version suggestion reads the same range: `feat` gives a minor bump, only `fix` a patch,
a `!` or a `BREAKING CHANGE` footer a major bump. The suggestion is shown with its reason and never
applied without the user's confirmation. Pre-1.0 versions are not special-cased: the user decides.

### Marking unverified statements
While drafting, each statement the command cannot trace to a PR, a commit or a command it ran carries an
inline mark, `[unchecked: <reason>]`. The presentation lists the marks grouped by section. Before the
notes file is written, a final pass removes every mark, as `write-pr` strips source tags. The file the
host receives therefore never holds a mark.

Two sections gate publishing. Breaking changes "None in this release" counts as resting on an unchecked
statement whenever a New features or Improvements entry changes something an existing user already has
(a changed default, a replaced flow, a removed option) and no source records that compatibility was
checked. Migration steps count the same way when a step's expected result is inferred. Until the user
confirms the statement or says they tested it, the command does not accept the confirmation word. A
confirmation is recorded in the next presentation as `confirmed by user`.

Alternative: show unchecked statements only in the presentation for every section. Rejected for these
two sections, because the earlier session showed the caveat reaching the user in chat after publishing
while the published notes still read "None".

### Publishing
After the word, one call creates the tag and the release together:

```
gh release create <tag> --target <base> --title <tag> --notes-file <file>
```

with the `glab release create <tag> --ref <base> --notes-file <file>` twin. Creating the tag through the
host avoids a local tag and a tag push. The command first checks `git ls-remote --tags origin <tag>` and
stops when the tag exists. The notes file is written with the file-writing tool under `.scratch/`,
because the hook refuses any shell text that contains a blocked word and a body may contain one. The exact
flags are confirmed against each CLI's help before the command file is written (task 1.1).

### The hook
`PreToolUse` on `Bash` refuses `gh release delete|edit|upload`, `glab release delete|update`, `gh api`
or `glab api` calls that use `DELETE`, `git tag -d` or `--delete`, `git push` with `--force` (a lease is
not enough here, since the command never pushes a branch), `--delete`, `-f`, `-d`, or a refspec starting
with `+` or a colon. It is a PowerShell one-liner in the style of `land.md`, tested in Python by pulling
the regex out of the file as `test_land_command.py` does.

### Where the command's own files go
The draft and the notes file live under `.scratch/release/` and are deleted after publishing or when
the run stops. Nothing is staged or committed. The notes may carry real repository links, which is
acceptable because they go to the host and never to a tracked file.

### What a new command needs here
Checked against how `write-issue` and `land` were added:

- The `jois-git` folder installs as one item, so `Install-Toolkit.ps1` needs no change.
- `check_toolkit.py` requires `disable-model-invocation: true` on every command outside its
  model-startable list, so `write-release` is covered with no edit. It stays out of that list.
- Docs: a section in `wiki/toolkit/Command-Details.md` and a row in `wiki/toolkit/Toolkit-Guide.md`.
- Tests: `toolkit/tests/test_write_release_command.py`.
- No change to `toolkit-skills`: its requirements do not name individual commands.

### Previous-release link
The header links to the previous release, built from the last tag and the repository URL taken from
`origin`. For the first release it reads `Previous: none`.

## Risks / Trade-offs

- [The "breaking" judgment is a heuristic and may over-flag or miss] → The gate triggers a question, not
  a block of the whole command, and the user can confirm in one reply.
- [A PR body is thin or missing, so the entry is vague] → The entry is written from the title and marked
  unchecked in the presentation instead of being padded.
- [`glab release create` flags differ from `gh`] → Task 1.1 reads the glab docs before the file is
  written, and the dry run covers the GitHub path only, so the GitLab path is verified by reading.
- [The notes name a real repository in links] → They are published, not committed, and the draft is
  deleted from `.scratch/` afterwards.
- [Live publishing is not tested] → By the project's rule, verification uses a mock repo and a stub `gh`.
  The first real release is the user's run, and the confirmation word is the guard.
