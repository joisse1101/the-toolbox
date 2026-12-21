# Proposal

## Why

Some Claude Code sessions have no built-in `Artifact` tool and offer `mcp__claude-artifacts__*` tools instead. The design-loop change taught the five design agents and the two design skills to accept either tool set. `jois-story-plan`, `/jois-code:run`, `/jois-code:validate` and `/jois-git:write-issue` still name only `Artifact`, so in such a session they cannot read an artboard, or wrongly report that they cannot (GitHub issue 201).

## What Changes

- In each of the four places, accept `mcp__claude-artifacts__read_file` with the canvas link (without any `#artboard-...` part) as `slug` and the same `path` as a second way to read a board. Report a missing tool only when the session has neither tool set.
- Add the replacement read tools to the `allowed-tools` line of `jois-story-plan` and of `write-issue`.
- `read_file` has no `out_dir`: with `path` it returns text and saves nothing. So the two places that save raw boards change as follows:
  - `write-issue` reads each board, `project/canvas.json` and the design system's `bundle.css` with `read_file`, then saves the text with `Write` under `.scratch/<name>-design/raw/` (`Write` is already in its `allowed-tools`). The bundle script runs on those files as before.
  - `jois-story-plan` stays read-only (the skill has no `Write` tool), and its bundle script needs files on disk. With only the replacement tools its copy-saving step (steps 1 to 4) saves no copy, says so plainly, and carries on. `jois-story-verify` already reports each artboard with no copy.
- `validate.md` states both read ways for an artboard with no copy, as the `code-validator` agent does.
- `run.md` step 4 stops for a missing tool only when the session has neither tool set.
- Bump `version` and `last_updated` of each edited skill and command.
- Update `plan-skill.test.mjs`, `test_run_command.py` and `test_write_issue_command.py` with asserts that both read ways are named.
- Test the edited skills in the story-to-code mock repo (`.scratch/mock-app/`), as `CLAUDE.md` describes, in a session without the `Artifact` tool, against a private mock canvas.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `plan-stories-skill`: reading a design board accepts either tool set, copies are saved only with the `Artifact` tool, a replacement-only session saves none and says so, and a session with neither reports it once.
- `code-slice-run`: the check before a designed slice passes when the session has either tool set.
- `toolkit-write-issue`: the artboard export reads with either tool and saves raw files with `Write` when only `read_file` is available.

`code-validation` needs no delta: its requirement already says the `code-validator` agent accepts both tools. Only the wording in `validate.md` lags behind it.

## Impact

- `toolkit/skills/jois-story-plan/SKILL.md` (`allowed-tools`, steps 1, 4 and 5)
- `toolkit/commands/jois-code/run.md` (step 4)
- `toolkit/commands/jois-code/validate.md` (the artboard sentence)
- `toolkit/commands/jois-git/write-issue.md` (`allowed-tools`, export step)
- `toolkit/tests/story/plan-skill.test.mjs`, `toolkit/tests/test_run_command.py`, `toolkit/tests/test_write_issue_command.py`
- No change to the design agents or the two design skills (already done).

Wiki pages:
- modified `wiki/contributing/toolkit/Command-Details.md` (the run command's Artifact tool check)
- modified `wiki/user-guide/Story-To-Code.md` (the Artifact tool wording for artboards with no copy)
- modified `wiki/user-guide/viewer/Story-Skills.md` (the plan skill's design reading, if it names only `Artifact`)
