# Design

## Context

`is_git_ignored` in the checker runs `git check-ignore -q -- <path>`. Git applies a rule that ends in `/` only to a path it knows is a folder, and for a path that does not exist it decides from the path text alone, so `dist` is not ignored by `dist/` until the folder exists, while `dist/` is. The repo's `scripts/check_docs.py` is a copy of the template file, and `check_init.py` reports it `stale` when the two differ, so both change together.

## Goals / Non-Goals

**Goals:** a missing folder ignored by a folder rule passes the path check in a clean checkout, such as CI.

**Non-Goals:** `check_init` calling an unmarked file stale, the publisher's dropped-flag wording and the hand-line move rule in `Docs-Setup.md` are follow-ups elsewhere.

## Decisions

- **Ask about the bare path and a child, and read the rule.** Send `path.rstrip("/")` and `<bare>/docs-check-probe` to one `git check-ignore -v -z --stdin` call, which prints the source, line, pattern and path of each match. Count the path as ignored when a match has a non-empty pattern that does not start with `!`. A file rule matches the bare path, and a folder rule (`dist/`) or a contents rule (`viewer/data/*`) matches the child. The first draft retried with a trailing `/`, but `-v` names only the last rule that matched, so in this repo's CRLF checkout the blank line 7 hid `viewer/data/*` on line 1 and ten `viewer/data/` paths failed. Neither spelling ends in `/`, so the empty pattern never matches. Reading the pattern matters because in a CRLF checkout git reads a blank `.gitignore` line as an empty pattern that matches any path ending in `/`, so `-q` alone passed every missing path written with a trailing slash on Windows while CI, on LF, failed it. The filter and the slash-free spellings close that existing false pass. The alternative, parsing `.gitignore` in Python, would duplicate git's rules and miss nested and global ignore files.
- **One git call per missing path.** A path that exists never reaches the git check, and `--stdin` keeps the child spelling in the same call.
- **The `Task-Agent.md` marker stays.** The run's evidence assumed `.gitignore` ignores `.claude/skills/`, but no rule does: it passed on Windows only through the empty pattern. Removing the marker would fail CI, and adding a `.claude/skills/` rule to this repo's `.gitignore` is a policy change outside this fix.
- **Wording only in `docs.md`.** The unmarked-file rule (show the diff, ask, replace on yes) stays. Only the question's text grows, so the change is pinned by tests and needs no live run.

## Risks / Trade-offs

A missing file named like `notes.txt` is also asked about as `notes.txt/docs-check-probe`. A folder rule `notes.txt/` would then exempt it, but that rule names a folder by intent, so the false pass is unlikely and harmless.
