# Proposal

## Why

The toolkit can open and restack pull requests but has nothing for the step after them: publishing a
release. Writing release notes by hand means re-reading every merged PR, sorting the entries into the
same sections each time, and remembering the one rule that hurts when missed, that a breaking change
must always be listed. A release is public and hard to undo, so it needs the confirmation step the PR
commands already have.

The notes were written once before, in a session on another project, and the user accepted that
project's v1.1.0 release as the template. That session showed the weak spot to design for: the notes
rested on guesses (for example, that an open session survives an upgrade) and the warning reached the
user only in chat, after publishing. This repo also has no tag yet, so the command cannot assume a
previous release exists.

## What Changes

- Add the command `/jois-git:write-release`, the single file `toolkit/commands/jois-git/write-release.md`.
  It reads the merged PRs since the last release, drafts the notes in the accepted layout, shows the
  draft, and creates the release only after the user types a confirmation word.
- Detect the host from the `origin` remote, as `write-pr` does: `gh` for GitHub, `glab` for GitLab.
- Fix the layout: a header block (version, date, status, audience, link to the previous release), then
  Summary, New features, Improvements, Bug fixes, Breaking changes, Migration steps, Deprecations and
  Known issues. A section with nothing to say reads "None in this release".
- Suggest the version from the commit types since the baseline (a new feature gives a minor bump, a fix
  a patch, a `!` or `BREAKING CHANGE` a major bump) and let the user confirm or change it.
- Ask for the start point and the version when the repo has no tag. Later runs read the last tag.
- Mark every statement that rests on a guess while drafting, and name those statements in the
  presentation. The command refuses to publish while the Breaking changes or Migration steps section
  rests on an unchecked statement, until the user confirms or tests it. Other unchecked statements
  appear in the presentation only. The marks are removed from the published body.
- Publish with the host's release command, which creates the tag on the default branch, only after the
  word. A hook blocks deleting a release or a tag, and force-pushing.
- Keep the draft and the notes file under `.scratch/` and delete them afterwards. Nothing from the notes
  is committed.
- Document the command in `wiki/toolkit/Command-Details.md` and `wiki/toolkit/Toolkit-Guide.md`.

No pre-release, draft release, release assets or changelog file in this version.

## Capabilities

### New Capabilities
- `toolkit-write-release`: the `/jois-git:write-release` command: host detection, baseline and version
  choice, the notes layout, sourcing entries from merged PRs, marking and gating unverified
  statements, and publishing only after confirmation.

### Modified Capabilities

None. `toolkit-skills` already requires every command to live under `toolkit/commands/` and the
installer to copy the `jois-git` folder as one item, so a new file there changes no requirement.

## Impact

- New file `toolkit/commands/jois-git/write-release.md`.
- New test `toolkit/tests/test_write_release_command.py`, in the style of `test_land_command.py`.
- `wiki/toolkit/Command-Details.md` and `wiki/toolkit/Toolkit-Guide.md`: a section and a table row.
- `toolkit/check_toolkit.py` already requires `disable-model-invocation: true` on every command not in
  its model-startable list, so the new file is covered without a change to the checker.
- No change to the viewer, the installer or any skill. `gh` is already assumed by the PR commands and
  `glab` stays optional.
