# Proposal

## Why

After a template of `/jois-init:opsx` or `/jois-init:docs` changes, the only way to learn which projects still carry the old text is to re-run each command and read its diff, which costs tokens and time per project. A dashboard that lists projects needs a cheap, deterministic answer per project and command, and the knowledge of what "current" means should stay in the toolkit, next to the templates (issue #189).

Two things stand in the way today. The two opsx blocks exist only as code inside `commands/jois-init/opsx.md`, so no script can read them as templates. And `/jois-init:docs` still writes a pull request checklist line that predates `/jois-git:write-pr`, which builds the PR body from its own template; the wiki duty the line reminds of is enforced by the OpenSpec docs rules and by `check_docs.py`, so the line is legacy and is dropped here rather than checked.

## What Changes

- A read-only check script, `check/check_init.py` in the `jois-init-docs-templates` skill, installed by `Install-Toolkit.ps1` at `~/.claude/skills/jois-init-docs-templates/check/check_init.py`. It takes a project folder and a command (`opsx` or `docs`) and prints JSON with a status (`up-to-date`, `outdated`, `not-set-up`, `not-applicable`) and one entry per expected block (`current`, `stale`, `missing`). It writes nothing, calls no model and needs only Python and git.
- The two opsx guidance blocks move from `opsx.md` into template files under `jois-init-docs-templates/opsx/`. `/jois-init:opsx` reads them from there, as `/jois-init:docs` reads its templates, and stops when the template folder is missing. The text the command writes does not change.
- The skill `jois-init-docs-templates` keeps its name, and its description widens to cover the opsx templates and the check.
- **BREAKING** (for projects already set up): `/jois-init:docs` no longer offers the pull request checklist line, and `pr-checklist-line.md` is removed. The report line loses its `PR line` field. On a re-run, when the host's PR template holds the old managed block, the command offers its removal on its own yes/no question, deleting the file when nothing else is left in it.

## Capabilities

### New Capabilities
- `init-block-check`: the read-only check that compares a project's `jois-init` managed blocks with the current templates and reports one status per command.

### Modified Capabilities
- `toolkit-init-docs`: the pull request checklist line is removed, a re-run offers to remove an existing one, the report and host rules drop the `PR line` part, and the template package also holds the opsx templates and the check.
- `toolkit-skills`: `/jois-init:opsx` reads its two guidance blocks from template files in the `jois-init-docs-templates` skill instead of holding them in the command file.

## Impact

- New: `toolkit/skills/jois-init-docs-templates/check/check_init.py`, `toolkit/skills/jois-init-docs-templates/opsx/openspec-opsx-apply-guidance.yml`, `toolkit/skills/jois-init-docs-templates/opsx/openspec-opsx-archive-guidance.yml`, and tests in `toolkit/tests/test_init_block_check.py` with mock projects under `toolkit/tests/fixtures/`.
- Changed: `toolkit/commands/jois-init/opsx.md` and `toolkit/commands/jois-init/docs.md` (version bumps), `toolkit/skills/jois-init-docs-templates/SKILL.md`, `toolkit/check_toolkit.py` (the template-script test rule must not demand a test file beside `check/check_init.py`, or must find it in `toolkit/tests/`), `toolkit/tests/test_apply_guidance.py`, `toolkit/tests/test_commit_rule.py` and `toolkit/tests/test_init_docs_command.py`.
- Removed: `toolkit/skills/jois-init-docs-templates/pr-checklist-line.md`.
- No new dependency: the check uses the Python standard library and `git`, both already needed by the docs templates.
- Machines with the toolkit installed need `Install-Toolkit.ps1` re-run before the check exists there.

Wiki pages:
- modified wiki/toolkit/Docs-Setup.md
- modified wiki/toolkit/Task-Agent.md
- modified wiki/toolkit/Task-Recipes.md
- modified wiki/toolkit/Toolkit-Guide.md
