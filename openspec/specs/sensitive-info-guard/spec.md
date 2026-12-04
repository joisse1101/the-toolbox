# sensitive-info-guard Specification

## Purpose

Blocks sensitive content with one shared matching function, used by a Claude write hook, git pre-commit and commit-msg hooks and the check command, so the three always agree and never print the matched text.

## Requirements

### Requirement: One matching function serves every entry point
The guard SHALL decide whether a text is sensitive with one shared matching function, used by the Claude hook, the git pre-commit hook and the `check` command, so that the three never disagree.

#### Scenario: Same verdict everywhere
- **WHEN** the same text is given to the Claude hook, the pre-commit hook and `check`
- **THEN** all three SHALL report the same matches

### Requirement: Built-in patterns block links and secrets
The guard SHALL block, with no list needed, claude.ai artifact and canvas links, a path that starts with a user's home folder, and common credential shapes (private keys, API tokens, connection strings). A link or path counts as a placeholder, and SHALL NOT be blocked, when it uses the approved placeholder form: an ID that starts with `mock`, the domain `example.com`, or a generic path such as `C:\Users\<you>\`.

#### Scenario: Real artifact link
- **WHEN** a text holds `https://claude.ai/artifact/` followed by an ID that does not start with `mock`
- **THEN** the guard SHALL report a match

#### Scenario: Placeholder artifact link
- **WHEN** a text holds `https://claude.ai/artifact/` followed by an ID that starts with `mock`
- **THEN** the guard SHALL report no match

#### Scenario: Home-folder path
- **WHEN** a text holds a path that starts with `C:\Users\` and a name that is not a placeholder
- **THEN** the guard SHALL report a match

### Requirement: Private term list is matched case-insensitively and by whole word
The guard SHALL match each plain entry of the private term list case-insensitively and as a whole word, so that a short term does not match inside a longer word. An entry written as a regular expression SHALL be matched as one.

#### Scenario: Whole-word match
- **WHEN** the list holds `Acme` and a text holds `acme corp`
- **THEN** the guard SHALL report a match

#### Scenario: Term inside a longer word
- **WHEN** the list holds `Acme` and a text holds `acmeter`
- **THEN** the guard SHALL report no match

### Requirement: A match never prints the sensitive text
The guard SHALL report a match by file, line number and kind, and SHALL NOT print the matched text or the list entry, so that hook output, logs and the conversation do not carry the sensitive value.

#### Scenario: Blocked write
- **WHEN** the hook blocks a write
- **THEN** its message SHALL name the file, the line and the kind, and SHALL NOT hold the matched text

### Requirement: Claude hook blocks writes before they happen
The Claude hook SHALL run before Claude's Write and Edit calls, SHALL check the text that would be written, and SHALL block the call with a message that tells Claude to rewrite as the rule says. It SHALL allow the call when there is no match.

#### Scenario: Write holds a match
- **WHEN** Claude's Write call carries a real artifact link
- **THEN** the hook SHALL block the call and the file SHALL NOT be written

#### Scenario: Write is clean
- **WHEN** Claude's Write call carries no match
- **THEN** the hook SHALL allow it and add no output

### Requirement: Pre-commit hook blocks what is staged
The git pre-commit hook SHALL check the staged changes, including the commit message when the hook stage allows it, and SHALL fail the commit when anything matches.

#### Scenario: Staged file holds a match
- **WHEN** a staged file holds a real artifact link
- **THEN** the commit SHALL fail with the file, the line and the kind

#### Scenario: Match in a removed line
- **WHEN** a match appears only in a line that the staged change deletes
- **THEN** the hook SHALL NOT block the commit

### Requirement: Missing list does not disable the built-in patterns
When the private term list does not exist, the guard SHALL still apply its built-in patterns and SHALL tell the user once that the list is missing.

#### Scenario: No list file
- **WHEN** `~/.claude/pii-terms.txt` does not exist and a text holds a real artifact link
- **THEN** the guard SHALL still report a match

### Requirement: Existing fixtures use the placeholder form
Every artifact link in the toolkit's committed tests and fixtures SHALL use an ID that starts with `mock`, so that the guard needs no exception for the repo's own files.

#### Scenario: Scan of the repo
- **WHEN** `check` runs over the tracked files of the repo with an empty term list
- **THEN** it SHALL report no match

### Requirement: Writes to git-ignored paths are allowed
The Claude hook SHALL NOT block a write whose target path git ignores, because such a file is never committed, and the real values the rule moves out of tracked files live there.

#### Scenario: Write to a git-ignored file
- **WHEN** Claude's Write call carries a real artifact link and the target path is git-ignored
- **THEN** the hook SHALL allow the call
