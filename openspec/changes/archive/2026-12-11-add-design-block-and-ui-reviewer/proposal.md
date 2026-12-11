# Proposal

## Why

A UI change that was designed on a claude.ai design canvas and then filed with `/jois-git:write-issue` reaches the next session as a loose pointer. The issue said only that the design was on the shared design canvas, in a few existing boards. It named no artifact, no page and no element, so the next session had to be told where the canvas was before it opened any board. When it did read the boards, it found four differences from the issue's own prose (a status dot, one state's wording, the tooltips and an accessibility role), because the issue had restated a design that lives on the boards. Nothing in the issue said the finished build had to match the boards, so the plan had no design check until the user asked for one and named the skills to run.

The artifact link cannot go into the issue, since it is a private claude.ai link. The names of the artifact, its pages and its artboards can, and they are enough for a session to find the design again.

## What Changes

- `/jois-git:write-issue` writes a fixed design block into the Design / Visuals section of a feature or task issue whenever the conversation holds a design. The block names the artifact, then for each artboard its page, its label, its file name and the element that changed on it. It also says that the artboards are the source of truth and carries a date.
- The command takes those names from the conversation only. When a design is mentioned but a name is missing, it asks for the names in its usual numbered list. It never writes a claude.ai link into the issue.
- The issue gets one acceptance criterion per artboard (its sizes and states) and one for the interactions the artboards show, so "the build matches the design" is something a reviewer can check. A task issue gets the same criteria in its Definition of Done.
- The Proposed Solution of such an issue describes behaviour and where the code goes, and leaves layout, look and wording to the artboards, so the issue and the design never become two sources of truth.
- The issue ends its design block with one how-to-check line that names the new `ui-reviewer` agent.
- The Task template gains the same optional Design / Visuals section the Feature template already has.
- A new agent `ui-reviewer` compares the finished, running UI with the named artboards at 1440 px and 390 x 844, tests the interactions the artboards show, and checks the page against `jois-design-ui-principles`. It reports per artboard and state whether the page matches or differs, with evidence. It runs on Sonnet, has no edit tools, and never commits, pushes or calls GitHub.
- `ui-reviewer` reads each artboard from a link, opened with the `Artifact` tool, or from a saved copy under `.scratch/artifacts/`, read with `Read`. The saved copy is also what makes the agent testable in a scratch repo, because a headless session has no `Artifact` tool.
- `toolkit/benchmark/model-choices.md` gets a row for `ui-reviewer`, and `python toolkit/check_toolkit.py` then checks the agent's model against it.
- Mock fixtures for the agent (a small static app and two artboard copies, one matching and one with planted differences) and one live trial of the agent in a scratch repo, on mock data only.

## Capabilities

### New Capabilities
- `ui-reviewer-agent`: the read-only agent that checks a built, running UI against named artboards and the UI design principles, and what its brief, its report and its limits are.

### Modified Capabilities
- `toolkit-write-issue`: the design block, where its names come from, the per-artboard acceptance criteria, the how-to-check line, no artifact links in the body, and the Task template's optional Design / Visuals section.

## Impact

- `toolkit/agents/ui-reviewer.md` (new), with a test `toolkit/tests/test_ui_reviewer.py` in the style of `test_code_validator.py`.
- `toolkit/benchmark/model-choices.md` (a baseline row for `ui-reviewer`).
- `toolkit/tests/fixtures/ui-reviewer/` (new): the mock app, the two mock artboard copies, the brief and the expected verdicts for the trial.
- `toolkit/commands/jois-git/write-issue.md` (steps, templates and rules), with a new test `toolkit/tests/test_write_issue_command.py`, since the command has none today. Version bump on both files.
- The installer needs no change, because it installs every `.md` file under `toolkit/agents/`. A new agent reaches a machine only after the user reinstalls it, so nothing in `~/.claude` changes during this change.
- Tracked examples use placeholder names (`mock-` prefixes), never a real artifact, page or product name.
- `code-validator` and `/jois-code:validate` are untouched. Their artboard rules stay in their own file, so the two agents can drift apart. A later change may let validate resolve an artboard by name from an issue.

Wiki pages:
- modified wiki/toolkit/Command-Details.md
- modified wiki/toolkit/Toolkit-Guide.md
- modified wiki/toolkit/Task-Recipes.md
