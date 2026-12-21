# Design

## Context

The five design agents and the two design skills already accept both tool sets. Their wording is the pattern to copy: `Artifact` with `action: read`, and, in a session with no tool of that name, `mcp__claude-artifacts__read_file` with the canvas link (without any `#artboard-...` part) as `slug` and the same `path`. Report a missing tool only when the session has neither. See proposal.md for why the four remaining places need the same.

`read_file` differs from `Artifact` in one way that matters here. It has no `out_dir`: with `path` it returns the text and saves nothing. Its `paths` form hands files to the client, which names and places them, so the location is probably outside the project and conflicts with the repo's stay-in-repo rule. Its `paths` form is also refused for an artifact that anyone but the user has written to. So `paths` is not a replacement for `out_dir`.

## Goals / Non-Goals

**Goals:**
- Each of the four files names both read ways and stops for a missing tool only when the session has neither.
- Each place that saves raw board files either works with the replacement tools or says plainly what it does instead.

**Non-Goals:**
- No change to the design agents or the two design skills.
- No new script, and no change to `bundle-artboard.mjs`.
- No use of the `paths` form of `read_file`.

## Decisions

**`write-issue` reads with `read_file` and saves with `Write`.** The command already lists `Write` in `allowed-tools`, so the export keeps its `.scratch/<name>-design/raw/` folder and the bundle script runs unchanged. The board text passes through the model, which is acceptable at artboard size. The alternative, asking the user to export the canvas by hand, is kept only for the existing exit code 3 case.

**`jois-story-plan` step 4 stays read-only.** Step 4 is the fallback for a canvas with no readable stylesheet, and it saves raw `<stem>.dc.html` into `<slice>/designs/`. Adding `Write` to a skill that has none widens its reach for a fallback of a fallback. With only the replacement tools it saves no raw copy, says so plainly, and carries on, exactly as step 5 does with no tool. `jois-story-verify` then reports each artboard with no copy. The same holds for steps 1 to 3 (read boards and stylesheet into `.scratch/artifacts/`, then bundle): the bundle script needs files on disk, and with only `read_file` the skill cannot put the text there. So in a replacement-only session the whole copy-saving step says it saves no copy, unless the session has `Artifact`. The `allowed-tools` line still gains the replacement read tools, so the skill can read a board to describe it.

**`run.md` and `validate.md` are wording only.** Step 4 of `run.md` checks for either tool. The sentence in `validate.md` is aligned with the `code-validator` agent, whose spec already accepts both.

**Test in the mock repo, in a session without `Artifact`.** The interactive session that runs the edited command is the one that has only the replacement tools, so the live test uses that session. A headless `claude -p` session has neither tool set and tests only the report-a-missing-tool path.

## Risks / Trade-offs

- [A global copy of a skill loads ahead of the project copy, so a live test could run the old text] → Check which copy the session loads before trusting a result. Give the skill under test a new name in the mock repo, or ask the user before removing or renaming a global copy. Never write to `~/.claude` without asking.
- [A live read of one board needs a canvas on claude.ai] → Use a private mock canvas the user approves or provides, and read only. Creating one writes to a real external system, so ask the user first, and fall back to the saved stage copies and the structural tests if they decline.
- [Board text through the model in `write-issue` could be altered] → The bundle script's own checks (holes, blob links, foreign scripts) still run, and the artboard is small markup.
- [The `plan-skill.test.mjs` asserts match wording, so they can drift from the skill] → Assert only the two tool names and the "neither" condition, as the design-agent tests do.
