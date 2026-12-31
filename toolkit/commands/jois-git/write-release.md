---
name: "JOIS: Write Release"
description: Draft release notes from the PRs merged since the last release tag, in one fixed layout, and publish the release on GitHub or GitLab with the host's CLI. Manual only; it marks every unverified statement, blocks publishing on an unchecked Breaking changes or Migration steps claim, and waits for the user's confirmation word.
disable-model-invocation: true
allowed-tools: Bash(git fetch:*), Bash(git log:*), Bash(git describe:*), Bash(git ls-remote:*), Bash(git rev-parse:*), Bash(git remote get-url:*), Bash(gh auth status:*), Bash(gh repo view:*), Bash(gh pr view:*), Bash(gh release create:*), Bash(glab auth status:*), Bash(glab repo view:*), Bash(glab mr view:*), Bash(glab release create:*)
hooks:
  PreToolUse:
    - matcher: Bash
      hooks:
        - type: command
          command: >-
            powershell -NoProfile -Command "if ([Console]::In.ReadToEnd() -match '(gh|glab)(\.exe)?[\x22\x5C\s]+(release\s+(delete|edit|update|upload)|api\b.*(-X|--method)\W*DELETE)|git(\.exe)?\s+(tag\b.*(\s-[a-zA-Z]*d|--delete)|push\b)') { [Console]::Error.WriteLine('write-release never deletes or edits a release, never deletes a tag and never pushes: the release call creates the tag on the host'); exit 2 }"
metadata:
  version: "1.0.1"
  last_updated: "2026-12-31"
---

# Write Release

Draft the notes of the next release from the PRs merged since the last release tag, and publish the release after the user confirms.

- The steps come first.
- The notes layout and the rules for unverified statements are in the sections below the steps.
- This file is complete on its own: copy it by hand into another project and it still works.

## Never

- Never publish before the user types the confirmation word.
  - "Yes" and "looks good" are not the word.
- Never publish while Breaking changes or Migration steps rests on an unchecked statement.
- Never delete a release or a tag.
  - This means no `gh release delete`, no `glab release delete`, no `git tag -d` or `--delete`, and no delete through `gh api` or `glab api`.
- Never edit an existing release.
  - This means no `gh release edit` and no `glab release update`.
  - `glab release create` updates a release that already exists, so step 1 stops on an existing tag and the call always carries `--no-update`.
- Never push.
  - This means no `git push` of any kind, no `--force`, no `--delete` and no refspec that starts with `+` or a colon.
  - The release call creates the tag on the host, so there is no local tag and nothing to push.
- A hook blocks all of the above.
- Never pass `--verify-tag`, `--prerelease` or `--draft` unless the user asks for it.
- Never invent an entry, a version, a start point or a date. Every entry rests on a PR or a commit.
- Never put the notes inline in a shell command. Write them to a file with the file-writing tool and pass the file.
- Never commit or stage anything.
- Never run a command the user has not agreed to, beyond the calls the steps define.

## Host

Read the host before any call to a hosting CLI. It picks `gh` (GitHub) or `glab` (GitLab) for the whole run.

### Reading the host

Run `git remote get-url origin` and take the host name from the URL. Three forms occur:

- `https://<host>/<path>`
- `ssh://git@<host>/<path>`
- `git@<host>:<path>`

If there is no `origin`, stop and say so. Change nothing.

### Classifying the host

Try these in order and use the first that fits:

1. `github.com` means GitHub. Use `gh` and never call `glab`.
2. A host name containing `gitlab` means GitLab. Use `glab` and never call `gh`.
3. Any other host: run `glab auth status --hostname <host>`. If it succeeds, the host is GitLab.
4. Otherwise stop and name the remote in the message. Draft and publish nothing. If `glab` could not be found (below), also say so.

When the chosen CLI is missing, or the login check fails for the host, say so and draft nothing.

### Finding glab

On Windows, when plain `glab` is not found, look for `C:\Program Files\glab\glab.exe`. If it exists, call it by that path for the rest of the run. Never add its folder to PATH, because that changes the user's machine. If it is absent too, stop, say `glab` is missing and name the folder you checked. Never install `glab`.

### Wording

On GitLab, call the item a "merge request" and number it `!<n>` in every reply and in the notes. On GitHub, keep "PR" and `#<n>`. The rest of this file says "PR" and `#<n>`; read it with the GitLab words on a GitLab host.

### Calls

Use the column for the host. The steps name a call generically and point here.

| Call | GitHub | GitLab |
|---|---|---|
| Login check | `gh auth status` | `glab auth status --hostname <host>` |
| Default branch | `gh repo view --json defaultBranchRef -q .defaultBranchRef.name` | `glab repo view -F json`, field `default_branch` |
| View a PR | `gh pr view <n> --json title,body,labels,files` | `glab mr view <n> -F json` |
| Existing-tag check | `git ls-remote --tags origin <tag>` (empty output: the tag is free) | same |
| Create tag and release | `gh release create <tag> --target <base> --title "<title>" --notes-file <path>` | `glab release create <tag> --ref <base> --name "<title>" --notes-file <path> --no-update` |

The notes always come from a file. Never pass them with `--notes`.

The create call is the only call that changes the host. It creates the tag on `<base>` and the release together.

## Steps

1. **Check.**
   - Start with the Host section: read and classify the host, find `glab` if needed, then run the login check. Use that host's column of the Calls table for every call below.
   - Get the default branch with the "Default branch" call. Below it is `<base>`.
   - Run `git fetch --tags`.
   - If `origin/<base>` does not exist, say so and stop.
2. **Baseline.**
   - Run `git describe --tags --abbrev=0 --match "v[0-9]*" origin/<base>`. Its output is `<last-tag>`, the most recent release tag reachable from the default branch.
   - When it finds no tag, ask the user for a start point (a commit or a date) and for the version, in one plain-text question, and end the turn. Read no PR and run no further command before the answer. Never guess either one.
   - With a start point, the notes are the first release: the header block reads `Previous: none`.
3. **Range.**
   - Run `git log --first-parent --format="%h %s%n%b%x1e" <last-tag>..origin/<base>`. With a start point from the user, use `<commit>..origin/<base>`, or add `--since="<date>"` for a date.
   - When the range is empty, say there is nothing to release and stop. Create nothing.
   - Squash merges put the PR number in each subject as `(#n)`. Read each `(#n)` with the "View a PR" call: its title, body, labels and changed files.
   - A subject with no `(#n)` is a direct commit. Write its entry from the subject, and name it in the presentation as a direct commit.
   - Use each PR's Type of Change boxes to choose the section (see Notes layout). A PR with no box ticked goes by its title's type and carries an unchecked mark.
4. **Version.**
   - Read the Conventional Commit types of the range and suggest the next version from `<last-tag>`:
     - A `!` after a type, or a `BREAKING CHANGE` footer, gives a major bump. Name that commit.
     - Otherwise a `feat` gives a minor bump.
     - Otherwise only `fix` gives a patch bump.
   - Show the reason with the suggestion, for example "a new feature caused the minor bump".
   - Do not special-case versions below 1.0: the user decides.
   - Never apply the suggestion without the user's confirmation. The user confirms or changes the version in the reply to the presentation of step 7. With a version from the user in step 2, show no suggestion.
   - Run the "Existing-tag check" for the chosen tag. When it prints a line, the tag exists: say so, create nothing and ask for another version.
5. **Draft.**
   - Write the notes in the layout of Notes layout, from the PRs and commits of step 3 only.
   - Mark each statement that rests on a guess with `[unchecked: <reason>]`, as Unverified statements says.
   - Fill the header block: the version, today's date, the status, the audience and the link to the previous release.
   - Take the title from the tag, for example `v1.2.0`, unless the user gives another.
6. **Scan.**
   - Scan the draft for a secret or credential: a token, a key, a password, a connection string or a private key block.
   - On a match, block publishing and name the section the match sits in. Never repeat the value.
   - Publish nothing until the user removes the match or says to leave it out of the notes. Then scan again.
7. **Present and stop.**
   - Show the tag, the target branch (`<base>`), the title, the full notes (with the marks), the suggested version and its reason, and every direct commit.
   - List every unchecked statement by section, each with its reason (Unverified statements).
   - When an unchecked statement sits in Breaking changes or Migration steps, state that the gate blocks the confirmation word, name the statement and ask the user to confirm it or test it (Unverified statements). Name no confirmation word then.
   - Otherwise name a common confirmation word that differs from your previous prompt's. Say: "Reply with <word> to publish this release, or tell me what to change."
   - Then end the turn and call no tool.
   - "Yes" or "looks good" is not the word. Create nothing and name the word again.
   - After any change request, including a new version, present again with a new word.
8. **Publish** after the word typed in reply to the most recent presentation.
   - Run the strip pass: remove every `[unchecked: ...]` mark from the notes.
   - Write the notes to `.scratch/release/notes-<tag>.md` with the file-writing tool. Never write them from a shell command.
   - Run the "Existing-tag check" once more. Stop when the tag now exists.
   - Run the "Create tag and release" call with the tag, `<base>`, the title and the notes file. Add no `--prerelease`, `--draft` or `--verify-tag` unless the user asked.
   - Delete the notes file afterwards, and also when the run stops before publishing. The delete is not in the allowed calls, so the user approves it at the normal prompt.
   - Commit and stage nothing.
9. **Report.**
   - Give the tag, the title and the release URL the call printed.
   - Say the notes file was deleted.
   - If the call failed, give its output, say nothing was created that you saw, and stop. Never retry with a different call.
   - Name the next step: the user checks the release page.

## Notes layout

The notes open with a header block, then the eight sections below in this order.

```markdown
**Version:** v1.2.0
**Date:** 2026-01-15
**Status:** Stable
**Audience:** Customers and developers
**Previous:** [v1.1.0](https://example.com/alice/app/releases/tag/v1.1.0)

## Summary
Two or three sentences on what this release is about.

## New features
- **Feature name**: Added the thing it does. [both] (#12) [Page title](https://example.com/alice/app/blob/main/wiki/Page.md)

## Improvements
- Made the thing faster. [developer] (#13)

## Bug fixes
- Fixed the crash on empty input. (#14)

## Breaking changes
None in this release

## Migration steps
None required

## Deprecations
None in this release

## Known issues
None in this release
```

- The header block lists the version, the date, the status, the audience and the previous release, in this order.
  - Status is `Stable`. Write `Pre-release` or `Draft` only when the user asked for one and the call carries the flag.
  - Audience names who the notes are for: customers, developers or both.
  - The previous link is `https://<host>/<owner>/<repo>/releases/tag/<last-tag>` on GitHub and `https://<host>/<owner>/<repo>/-/releases/<last-tag>` on GitLab, built from the `origin` URL.
  - On the first release, with no earlier release, the line reads `**Previous:** none`.
- The section names and their order are fixed: Summary, New features, Improvements, Bug fixes, Breaking changes, Migration steps, Deprecations and Known issues. Keep all eight, even when empty.
- A section with no entries reads `None in this release`. Migration steps reads `None required`.
  - Never pad an empty section with entries that break nothing, or with an entry no PR or commit supports.
- Choose the section from the PR's Type of Change boxes:
  - New feature goes under New features.
  - Bug fix goes under Bug fixes.
  - Breaking change goes under Breaking changes, whether a commit marks it with `!` or `BREAKING CHANGE`, the PR ticks the box, or you judge that it breaks existing behavior. The entry says what breaks. A PR that also ticks New feature or Bug fix is listed in that section too.
  - Refactoring, Documentation and Tests go under Improvements only when a reader of the notes can see the effect, with the tag `[developer]`. Otherwise leave them out and name them in the presentation as left out.
  - Deprecations and Known issues come from statements in a PR body that say so. Otherwise they read `None in this release`.
  - Migration steps list what a user does to move to this version, taken from the PR bodies of the Breaking changes entries.
- Each entry is one line in the past tense.
  - Every entry carries an audience tag, `[customer]`, `[developer]` or `[both]`, except entries under Bug fixes, which carry none.
  - Each entry ends with its PR number, as `(#<n>)`. A direct commit ends with its short hash.
  - A New features entry starts with a bold feature name, then a colon.
  - A New features entry ends with a link to the wiki page when a PR of that entry changed a page under `wiki/`. Build it as `[<page title>](https://<host>/<owner>/<repo>/blob/<base>/<path>)` on GitHub, and with `/-/blob/` on GitLab. Read the changed files from the "View a PR" call.
  - With several wiki pages, link the one the PR changed most. The entry has one link.

## Unverified statements

A statement is unverified when it rests on a guess rather than on a PR, a commit or a command you ran. Examples are a migration step inferred from a diff, a "None" that assumes nothing breaks, a feature name or audience chosen without a source, and an entry written from a title alone because the PR body is empty.

- Mark it while drafting: put `[unchecked: <reason>]` right after the statement. The reason says what is missing, for example `[unchecked: inferred from the diff, no source records the result]`.
- The presentation lists every marked statement grouped by section, with its reason. A statement the user confirmed in an earlier round is listed as `confirmed by user`.
- The strip pass (step 8) removes every mark. The file the host receives never holds one.

### The gate

Two sections can block publishing: Breaking changes and Migration steps.

- Breaking changes reading `None in this release` rests on an unchecked statement when a New features or Improvements entry changes something an existing user already has (a changed default, a replaced flow, a removed option) and no source records that compatibility was checked.
- A Migration steps entry rests on an unchecked statement when its expected result is inferred.
- While either section holds such a statement, the command does not accept the confirmation word. Name the statement, and ask the user to do one of these:
  - Confirm it in a reply, for example "confirmed: nothing breaks for existing users".
  - Test it and say what they ran and saw. The command never runs the software to test a claim.
- After the reply, mark the statement `confirmed by user` in the next presentation and name a confirmation word then.
- The gate applies to these two sections only. An unchecked statement in Summary, New features, Improvements, Bug fixes, Deprecations or Known issues is listed in the presentation and does not block the word.
