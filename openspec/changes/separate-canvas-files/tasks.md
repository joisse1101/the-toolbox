# Tasks

## 1. Bundle script

- [x] 1.1 In `toolkit/skills/jois-story-plan/bundle-artboard.mjs`, add `--canvas <name>` as D1 of design.md says: it names the stylesheet and every copied canvas file, a name outside lowercase words joined by hyphens exits 2, and it is refused with `--scan-only`. Update the header comment and the usage text. Add a test in `toolkit/tests/story/bundle-artboard.test.mjs` for each scenario of "The bundle script can name the canvas in its file names", with two made-up canvases bundled into one folder and the content of each copy checked. Verify: `node --test toolkit/tests/story/bundle-artboard.test.mjs` passes.

## 2. Plan and its reader

- [x] 2.1 In `toolkit/skills/jois-story-plan/SKILL.md`, "Save the design copies", pass `--canvas <name>` when the `Design` lines name more than one canvas, and drop the sentence that a later copy replaces the earlier one. In "Read the sources" and in `references/reading-sources.md`, save the stylesheet of each canvas as `bundle.<canvas>.css` when there is more than one, with `canvas-<n>` for an old link (D3). Name the new file names in "Files this skill writes". Set `version` to 2.5.0 with today's `last_updated`. Update `toolkit/tests/story/plan-skill.test.mjs`. Verify: `node --test toolkit/tests/story/plan-skill.test.mjs` passes.
- [x] 2.2 In `toolkit/agents/slice-reader.md`, "Artboards", state the same rule for the stylesheet of each canvas, and set `version` to 1.2.0 with today's `last_updated`. Update `toolkit/tests/test_plan_agents.py`, whose version and date checks cover all three agents. Verify: `python -m pytest toolkit/tests/test_plan_agents.py` passes with the project's `.venv`.
- [x] 2.3 Docs task: modified wiki/user-guide/viewer/Story-Skills.md, modified wiki/user-guide/Story-To-Code.md. Say how the files are named when a slice uses more than one canvas. Verify: `python scripts/check_docs.py` passes.

## 3. Final check

- [x] 3.1 Run the project's test commands for the whole change and complete any fixes the failures need. Verify: `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test <abs>/toolkit/tests/story/*.test.mjs` and `python scripts/check_docs.py` all exit 0.

## Workflow follow-up

- The user reinstalls `jois-story-plan` and the `slice-reader` agent before the change reaches other projects.
