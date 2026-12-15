# Proposal

## Why

The final end-to-end run of issue #172 found that the docs checker reports a missing folder as "path does not exist" even when `.gitignore` ignores it. A rule written as `folder/` matches only a folder that exists, so `git check-ignore dist` fails when `dist/` is absent, as `.claude/skills/` is in a clean CI checkout. This repo worked around it with an ignore marker in `wiki/toolkit/Task-Agent.md`. The same run showed that `/jois-init:docs` asks to replace an unmarked script without saying that the repo's own edits in it are lost on a yes.

## What Changes

- The shipped docs checker asks git about the path without its trailing `/` and about a made-up file inside it, so a missing folder that a `folder/` rule ignores counts as ignored. It reads which rule matched and counts only a non-empty rule that is not a `!` negation, because git reads a blank line of a CRLF `.gitignore` as an empty pattern that matches every path ending in `/`. A missing path that no rule ignores still fails, on Windows as in CI.
- The repo's own `scripts/check_docs.py` stays byte-identical to the template.
- Tests in both checker test files cover a missing folder ignored by `folder/`, with and without a trailing slash in the inline path, a missing path that is not ignored, a CRLF `.gitignore` with a blank line, and a real rule above that blank line.
- The `<!-- docs-check: ignore -->` marker on line 11 of `wiki/toolkit/Task-Agent.md` stays. No `.gitignore` rule ignores `.claude/skills/`; it passed on Windows only through the empty pattern, so the marker is what keeps CI green.
- `/jois-init:docs`: when it asks to replace a whole-file template (a checker, builder or publisher script, a test or a workflow) that has no markers, the question says plainly that the file has no markers, names the repo's own edits by a short diff summary, and says they are lost on a yes. When a line in the file states that the repo owns it, the question names that line too. The rule itself does not change.
- Versions: `docs.md` 1.11.0 to 1.11.1 and the template `SKILL.md` 1.9.1 to 1.9.2, with their test pins.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-init-docs`: the recursive docs check exempts a missing folder that a `folder/` rule ignores, and the question for an unmarked whole-file template says what a yes loses.

## Impact

- `toolkit/skills/jois-init-docs-templates/scripts/check_docs.py` and `scripts/check_docs.py`.
- `toolkit/skills/jois-init-docs-templates/scripts/tests/test_check_docs.py` and `scripts/tests/test_check_docs.py`.
- `toolkit/skills/jois-init-docs-templates/SKILL.md` (version).
- `toolkit/commands/jois-init/docs.md` (the unmarked-file bullet, and a pointer to it from step 2) and `toolkit/tests/test_init_docs_command.py`.

Wiki pages:
- modified wiki/toolkit/Docs-Setup.md
