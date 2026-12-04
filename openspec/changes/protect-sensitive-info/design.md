# Design

## Context

The toolkit already ships rules, skills and a PowerShell installer, and its rules load from `~/.claude/rules`. The installer never touches hooks and writes one `settings.json` key (see `toolkit-skills`). The design skill already keeps real artifact links in a git-ignored `designs.json` and writes only a canvas name into tracked files, which is the pattern this change generalises. The repo's tests hold fake artifact IDs of mixed shapes (`abc123`, `zzz999`, `mockhabits0001`). The motivation and scope are in proposal.md and the requirements are in the three new specs.

## Goals / Non-Goals

**Goals:**
- One matching function that the Claude hook, the git hook and the CLI all call.
- A private term list that no repo can commit.
- A tool the user can run from any folder, with no change to the user's machine made by the installer.

**Non-Goals:**
- Catching a real person's name that is in no list. Only the rule's judgment can do that.
- Sharing the list with a team, or supporting macOS and Linux.
- Scanning git history for sensitive content committed earlier.
- Editing PATH, `settings.json` hooks or `.git/hooks` automatically.

## Decisions

### PowerShell 5.1 for the tool, with a thin `.cmd` launcher

The matching code is written in PowerShell, because the toolkit's installer already is, and `-match` is case-insensitive by default, with `[regex]::Escape` and `\b` for whole words. It targets Windows PowerShell 5.1, which every Windows machine has, and so also runs on PowerShell 7. A `.cmd` launcher in `bin/` calls it with `-NoProfile -ExecutionPolicy Bypass -File`, so the command works in `cmd.exe` and PowerShell whatever the execution policy is. The launcher finds the script from `%~dp0`, so it holds no absolute path.

Alternatives: Node would start faster (a hook runs on every write), but the user chose PowerShell. A pure-batch tool would be hard to get right for whole-word and regex matching. The cost of PowerShell is about half a second of start-up per hook call, which is accepted; the hook only runs for Write and Edit.

### Code lives in `toolkit/protect/`, launchers in `bin/`

The zone rule says `toolkit/` imports nothing outside itself, so the scripts and the shared function sit in `toolkit/protect/` and `bin/` holds only launchers that point at them. `bin/` goes on PATH, so everything in it runs from anywhere. It stays small and holds only tools the user trusts, and `CLAUDE.md` says so when it lists the new zone.

### List format and place

`~/.claude/pii-terms.txt` is a plain text file with one entry per line, written as `kind<TAB>term`, where `kind` is `brand`, `identity` or `link`, and a term that starts with `re:` is a regular expression. Plain text keeps the file easy to read and to repair by hand. It lives in the home folder so that no repo can commit it and one list serves every project. The tool refuses to write it when its path resolves inside a git repository.

### The Claude hook

It is a `PreToolUse` hook for `Write`, `Edit` and `MultiEdit`. Claude Code passes the call as JSON on standard input, and the hook reads the text that would be written (`content` or `new_string`) and the target path. When the path is git-ignored (`git check-ignore`), it allows the call, because the real values the rule moves out of tracked files must have somewhere to live. On a match it exits with code 2 and writes the file, line and kind to standard error, which Claude Code returns to Claude, together with the instruction to rewrite as the rule says. The message never holds the matched text. The hook is wired by the user in `settings.json`, and the wiki gives the snippet. Shell redirects in a Bash call are not seen, which is why the pre-commit hook exists.

### The git hooks

Two small shell files, `pre-commit` and `commit-msg`, each call the same PowerShell entry point. `pre-commit` scans the added lines of `git diff --cached`, and `commit-msg` scans the message file. A match in a line that the commit removes is ignored, so cleaning up an earlier leak is never blocked. Git hooks live in `.git/hooks`, which is not versioned, so the wiki gives the copy command and `jois-protect doctor` reports when they are missing. In a worktree, hooks are shared with the main checkout through the common git folder, which suits the same list for all of them.

### Placeholders are one approved set

Approved placeholders are IDs that start with `mock`, the domain `example.com`, generic paths such as `C:\Users\<you>\`, and a short list of fake names kept in one place that both the rule and the matching function read. One set means the rule can name exactly what to write and the hook needs no case-by-case exceptions. The existing fixtures are renamed to the `mock` form for the same reason.

### The installer prints, never edits

A full global install ends with the PATH message described in the `toolkit-skills` delta. The installer works out the `bin/` path from `$PSScriptRoot`, compares it with the user's PATH entries, and prints a ready command. It does not run it, because changing PATH changes the whole machine and the toolkit's installs stay inside Claude's folders. `jois-protect doctor` checks the same facts later and prints a fix command for each problem.

## Risks / Trade-offs

- A name in no list gets through the hook → the rule covers it, and `check` can scan existing docs on demand.
- The hook and the pre-commit hook could drift apart → both call one function, and a test feeds the same texts to all three entry points.
- The PowerShell start-up delay may annoy on every write → measure it in the tests' notes; if it is too slow, narrow the hook's matcher to markdown, code and config files.
- A PATH entry that points at a deleted worktree → the installer warns when it runs from a worktree, and `doctor` flags it.
- Git hooks are not versioned and may be missing on a fresh clone → `doctor` reports it and prints the fix.
- The list file is plain text in the home folder, so anyone with access to the account can read it → it holds only terms to block, and `list --mask` avoids printing it in shared screens.

## Migration Plan

Nothing is migrated automatically. The user installs the rule with the installer, adds `bin/` to PATH, wires the two hooks by the wiki's snippets, and adds terms with `jois-protect add`. The fixture rename lands in the same change as the guard, so the repo's own files pass. To roll back, remove the hook entries from `settings.json` and `.git/hooks` and uninstall the rule; the list file can stay or be deleted by hand.
