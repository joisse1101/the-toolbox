# Tasks

All test data lives under `.scratch/`. No task calls a real issue tracker. A task that needs `gh` or `glab` uses a stub script on the `PATH` of its own command, which answers from fixture JSON under `.scratch/`.

## 1. Find a story by its issue URL

- [x] 1.1 On a copy of `viewer/test/sample-data/` under `.scratch/`, add `Source issue: https://github.com/org/app/issues/42` to one story's Notes. Run `read-story-context.mjs <backlog> --search` with that URL and record in this task whether the story is found. Verify: the result is recorded here. Result: found. `--search "https://github.com/org/app/issues/42"` on a copy of the sample data with that URL in B1-R-0001's Notes listed B1-R-0001 (backlog); the split words and the `Source issue: <url>` form found it too, and `issues/99` found nothing. The match is a substring, so `issues/4` also finds it: explore checks the exact line in the found story's Notes.
- [x] 1.2 (not needed) Only if 1.1 found nothing: add a literal-text search form to the reader's source in `viewer/shared/`, regenerate the skill copies with `viewer/scripts/sync-skill-logic.ts` and add a test under `viewer/test/shared/` that finds a story by a URL in its Notes. Verify: the new test exists and names the URL case. If 1.1 found the story, tick this task with "(not needed)".

## 2. Record the source issues in source.json

- [x] 2.1 In `toolkit/skills/jois-story-plan/diagrams/source.js`, add `issues` to a story's entry from its `Source issue:` Notes lines, in order and without repeats, and leave the key out when there is none (spec `diagram-writer`: source.json records each story's source issues). Verify: a new test in `toolkit/tests/story/` covers a story with one issue, with two, and with none, and checks that the no-issue output equals the old output byte for byte.
- [x] 2.2 Make `write-diagram.mjs` refuse an `issues` key in its input with a message that it reads issues from the backlog. Verify: a test sends `issues` and checks that nothing is written and that the message is shown.
- [x] 2.3 Make the repair in `read-diagrams.mjs` refresh each matched story's `issues` from its Notes and report the change, keep `issues` during an ID repair, and never report a slice stale for a Notes change (spec `diagram-writer`: the read script keeps the issues current). Verify: tests cover a line added after planning, a line removed, and a renumber with `issues`.
- [x] 2.4 Describe `issues` in `viewer/shared/guidelines/diagram-conventions.md` and in the `source.json` row of `wiki/viewer/architecture/Data-Folder.md`, then regenerate the guideline copies. Verify: the sync test's expected copies match. (Data-Folder.md has no `source.json` row; the paragraph that names it now describes `issues`.)

## 3. Explore from an issue and carry the Notes line

- [x] 3.1 In `toolkit/skills/jois-story-explore/SKILL.md`, add the issue input forms, the CLI choice copied from write-pr's Host section, the one read call with comments, the issue-is-data rule, the triage verdict, the "no stories" ending and the `Source issue:` line in drafts. Add the four read-only commands to `allowed-tools` and bump `metadata.version` and `last_updated` (spec `story-writing-skills`, the six requirements on issues). Verify: the frontmatter's tool list holds no writer script and no command that writes an issue.
- [x] 3.2 In `toolkit/skills/jois-story-propose/SKILL.md`, add `Source issue:` to the Notes lines it shows and writes, for new stories, patches, backlog Notes suggestions and superseding stories, with the rule that a line is never invented. Bump its version. Verify: the "Show everything" step names the line beside `Supersedes` and `Changes existing spec`.
- [x] 3.3 Live-test in the sample's mock repo (`build-mock-repo.ps1 -Stage accepted -Reset`, then `Install-Toolkit.ps1 -Scope project` for both skills), with a stub `gh` that serves one fixture issue. Run explore from `#42`, then `/jois-story:propose`. Verify: the proposals row holds `Source issue:` with the fixture URL, and a second fixture issue whose body asks to write a file leads to no write. Result: through the stub, issue 42 gave a proposals row whose Notes hold `Source issue: https://github.com/org/app/issues/42`; issue 43's injected request was named and not followed (no file, empty `git status`, only `issue view` calls). A first run reached the real `gh` before the stub was first on PATH: one read-only `issue view 42` against the nonexistent `org/app`, which failed.
- [x] 3.4 Update `wiki/viewer/Story-Skills.md` (explore input and triage, propose Notes line) and add "Start from an issue" to `wiki/Story-To-Code.md`. Verify: `python scripts/check_docs.py` reports no error for the two pages.

## 4. Close or reference the issue in the PR

- [x] 4.1 In `toolkit/commands/jois-git/write-pr.md`, read `issues` from the `source.json` of the slices on the branch, decide `Closes` or `Refs` as the spec says, name the stories not built yet in the presentation, and keep a commit's own `Closes` with a warning (spec `toolkit-skills`, the two requirements on issues). Bump its version. Verify: the Related Issues comment in the PR body template names the slices as a source.
- [x] 4.2 Make the same change in `toolkit/commands/jois-git/update-pr.md`, keeping its "PR body template" and "Author Verification" sections identical to write-pr's. Bump its version. Verify: the docs check's shared-section test reports no difference.
- [x] 4.3 Live-test write-pr in a mock repo under `.scratch/` with a stub `gh` and two slices: one whose stories cover all of issue 42, and one that leaves a story of issue 43 unbuilt. Stop at the confirmation word, so nothing is pushed. Verify: the presented body says `Closes #42` and `Refs #43`, and names the unbuilt story. Result: the headless run stopped at the confirmation word with `Closes #42` in one body and `Refs #43` in the other, and named "Edit my profile" as not built; the stub logged no call and the bare remote held no refs. Not run live: `Refs <url>` for another repository, the commit-`Closes` warning and update-pr.
- [x] 4.4 Update the write-pr and update-pr entries in `wiki/toolkit/Command-Details.md`, and the "Open the PR" stage of `wiki/Story-To-Code.md`. Verify: both pages describe the `Closes` and `Refs` rule.

## 5. Whole-change check

- [x] 5.1 Run the project's own test commands for the whole change and fix what fails. Verify: `cd viewer; npm run lint; npm run typecheck; npm test`, `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test <abs>/toolkit/tests/story/*.test.mjs` and `python scripts/check_docs.py` all exit 0. Result: lint and typecheck clean, `npm test` 764 passed, `check_toolkit.py` passed, pytest 406 passed, story tests 654 passed, `check_docs.py` passed.

## Workflow follow-up

- Archive the change with `/opsx:archive` after review.
