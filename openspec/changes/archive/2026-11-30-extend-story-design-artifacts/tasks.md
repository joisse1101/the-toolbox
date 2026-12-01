# Tasks

## 1. Shared logic: canvas names and the new `designs.json` shape

- [x] 1.1 In `viewer/shared/skill-support/design-index.ts`, extend `parseDesignsText` to read the new shape (`designSystem`, `canvases`, `pages`, scope entries with `canvas`) and still read old `{ scope, url }` entries. Verify: new cases in `viewer/test/shared/design-index.test.ts` cover both shapes and each refusal message.
- [x] 1.2 Add `resolveCanvas` to the same module, as design.md ("Canvas names are unique per data folder") describes: a link resolves to itself, a name resolves through the own backlog first and then the others, and anything else is unresolved. Verify: test cases in `design-index.test.ts` for own backlog, other backlog, old link and unresolved.
- [x] 1.3 In `viewer/shared/skill-support/plans-files.ts` and `viewer/shared/guidelines/plans-files.md`, set `designs.json` to `local`. Verify: `viewer/test/shared/plans-files.test.ts` and `plans-files-git.test.ts` expect `designs.json` to be ignored and `design-index.csv` to stay untracked and not ignored.
- [x] 1.4 Run `node viewer/scripts/sync-skill-logic.ts` from the repo root so the skills' `lib/` copies match. Verify: `git status` shows the regenerated `lib/` files and the guideline copies, and the sync script reports no difference on a second run.

## 2. Design skill writers and checker

- [x] 2.1 Extend `toolkit/skills/jois-story-design/write-design-pointer.mjs` with the three request forms from design.md ("Writers"): design system, canvas name (with `pages`), and scope with a canvas name. Add the cross-backlog name uniqueness check. Verify: `toolkit/tests/story/write-design-pointer.test.mjs` covers each form, a name taken by another backlog, a second canvas for one scope, and read-back.
- [x] 2.2 Change `write-design-index.mjs` so that `canvas` must be a name defined by the backlog's `designs.json`, accept stems ending in `-interaction`, and add the `renameCanvas` request form. Verify: `toolkit/tests/story/write-design-index.test.mjs` covers a refused link, an unknown name, an interaction stem, and a rename that rewrites only the rows holding the old link.
- [x] 2.3 Add the `canvases:` section (text and `--json`) to `check-design-index.mjs` in the design skill. The plan skill's copy is the same script, so update both. Verify: `toolkit/tests/story/check-design-index.test.mjs` covers resolved, unresolved, old-link and no-`designs.json` cases.
- [x] 2.4 Update the fixtures `toolkit/tests/story/fixtures/habits/designs.json` and `design-index.csv` to the new shape, and keep one fixture backlog in the old shape so the old-link path stays tested. Leave the story-to-code sample's recorded stages unchanged. Verify: `toolkit/tests/story/sample-stages.test.mjs` still reads the sample's old links.

## 3. Design skill instructions and conventions

- [x] 3.1 Rewrite the affected sections of `toolkit/skills/jois-story-design/SKILL.md`: finding the design system and pages canvas once per machine, designing from the design system, the shared pages canvas, interaction artboards, canvas names in the index, the local `designs.json` and the gitignore note, and the conversion offer for old links. Bump `metadata.version` and `last_updated`. Verify: every requirement in `specs/story-design-skill/spec.md` maps to a section, checked by reading the skill side by side with the delta.
- [x] 3.2 Update `viewer/shared/guidelines/design-conventions.md`: the `designs.json` shape, the `Canvas` column as a name, the interaction artboard name and content, resolution, and old links. Re-run the sync from 1.4. Verify: the generated copies under both skills' `references/` match the source.

## 4. Plan, apply and validate

- [x] 4.1 In `viewer/shared/guidelines/diagram-conventions.md` (section 10), change the `Design:` line form to `<canvas>#artboard-<stem>`, and say that an old full link still passes. Re-run the sync. Verify: `toolkit/tests/story/tasks-design.test.mjs` and `write-diagram-design.test.mjs` gain cases for a canvas-name link and an interaction stem, and keep their old-link cases.
- [x] 4.2 Add the `canvases:` resolution for a slice's `tasks.md` to `toolkit/skills/jois-story-plan/read-diagrams.mjs --slice`. Verify: new cases in `toolkit/tests/story/diagram-scripts.test.mjs`, on a mock `.plans/` tree in a temp folder, cover resolved, unresolved and old-link lines.
- [x] 4.3 Update `toolkit/skills/jois-story-plan/SKILL.md`: open artboards through the checker's resolved links, cite artboards as `<canvas name>#artboard-<stem>`, and add the unresolved-name path from the plan-stories-skill delta. Verify: by reading the skill against `specs/plan-stories-skill/spec.md`.
- [x] 4.4 Update `toolkit/commands/jois-code/apply.md` and `validate.md` to replace canvas names with the links `read-diagrams.mjs` prints, and to pass unresolved names marked as such. Update `toolkit/agents/task-applier.md` and `code-validator.md` for interaction artboards (follow or test the rules and edge cases, never size a page to them) and for the unresolved reason. Verify: by reading the four files against `specs/code-validation/spec.md` and design.md ("Resolution is printed by the scripts the stages already run").

## 5. Docs and full check

- [x] 5.1 Update `wiki/Story-To-Code.md` (the Design row of the files table), `wiki/viewer/Story-Skills.md`, `wiki/viewer/architecture/Data-Folder.md` and `wiki/toolkit/Toolkit-Guide.md` for the design system, the pages canvas, interaction artboards, the local `designs.json` with the `git rm --cached` note, and canvas names. Verify: `python scripts/check_docs.py` passes.
- [x] 5.2 Run the project's own test commands for the whole change and fix what fails. Verify: `cd viewer; npm run lint; npm run typecheck; npm test`, then `node --test <abs>/toolkit/tests/story/*.test.mjs`, then `cd toolkit; python check_toolkit.py; python -m pytest` through the toolkit's `.venv`, each with exit code 0.

## Workflow follow-up

- Test the edited `jois-story-design` live in the sample's mock repo (`build-mock-repo.ps1 -Stage accepted -Reset`, then a project-scope install), as CLAUDE.md describes. Ask the user first, because it publishes to a real canvas.
- Archive the change after review, and sync the delta specs into `openspec/specs/`.
