# Design

## Context

A hook is one line in the frontmatter, `powershell -NoProfile -Command "..."`. Bash reads that line first. Inside double quotes bash changes only a backslash before `\`, `$`, a backtick, `"` or a line break, and it expands `$` and backticks. Four hooks hold `[\x22\\\s]`: `land.md`, `update-pr.md`, `write-pr.md` and `write-release.md`. Bash passes on `[\x22\\s]`, which means a quote, a backslash or the letter s, so a space no longer matches. When Node or Python starts `bash -c` on Windows, one backslash is already lost on the way, and `[\x22\s]` arrives: a space matches and a backslash does not. Both were seen in runs with fake input. Which way Claude Code itself starts bash was not checked. The other hooks of the toolkit already write `\x5c`, or need no backslash, and hold nothing that bash changes.

CI runs on Linux without `powershell`, so a test that needs it would never run there.

## Goals / Non-Goals

**Goals:**
- The four hooks match what their Python tests already say they match.
- The same mistake in any later hook fails in CI.

**Non-Goals:**
- No new blocked call. The gap of `git -C <folder> push` belongs to `cover-land-edge-cases`.
- No move of the hooks into script files.

## Decisions

**Write the backslash as `\x5C`.** `[\x22\\\s]` becomes `[\x22\x5C\s]`. It means the same to .NET and Python, and bash leaves it alone. Four backslashes would also survive bash, but would be wrong when another shell runs the hook. All four change together, because tests require `land`'s hook to start with the one of `update-pr`, and `write-pr` and `update-pr` to be equal.

**Two layers of test, in one new file `toolkit/tests/test_hooks_in_bash.py`.**
1. What bash hands over, on every platform. Bash runs the hook line from a script file, so that nothing is lost before bash reads it, after a shell function named `powershell` that prints its last argument. The output must equal the text between the outer quotes in the file. This starts no PowerShell and works in CI.
2. The real run, where `powershell` is on PATH. Bash runs the hook line with a tool call as JSON on standard input, and the exit code must be 2 or 0.

**The test finds the hooks itself.** It reads each markdown file under `toolkit/commands` and `toolkit/agents` and takes every hook command from its frontmatter. A table holds the blocked and allowed calls per hook. A hook with no entry fails the test.

**Keep it fast.** Each PowerShell start takes about a second. A session fixture runs all calls once through a small thread pool (four workers), and the parametrized tests read the results. Use only two or three calls per hook, because the Python tests cover the patterns in detail. The four fixed hooks also get the quoted full path.

**Share the bash finder.** `_find_bash()` in `test_land_watch.py` finds Git Bash, because plain `bash` can be WSL on Windows. Move it to a small helper module next to `land_git.py` and use it from both files.

## Risks / Trade-offs

- [The hook now refuses commands that only mention a merge, such as a commit message with `gh pr merge` in it] → This is the documented behaviour. The commands already say to pass such text from a file.
- [A test sends text such as `git push --force` to a hook] → It is input to the hook only. Nothing runs it.
- [Installed copies stay broken until the user reinstalls] → The run's summary says so. Nothing writes to `~/.claude`.
