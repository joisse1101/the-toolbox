# Story-to-code sample

A small habit and focus tracker, plus the saved result of every stage of the story-to-code flow. It lets you explain the flow, or test an edited skill, without building a project by hand and without paying for a full model run each time.

Nothing here is installed by the toolkit installer, and nothing in it imports a file outside `toolkit/`.

## What is in it

- `app/`: the baseline app (Vite, TypeScript, Tailwind CSS, browser local storage) with a habit list and daily check-off, a Pomodoro timer and a task category picker. It plays no sound.
- `wiki/`: the app's wiki. `wiki/Future-Releases.md` lists features not built yet, so a rerun of the flow always has something to add.
- `CLAUDE.md`: the mock repo's instructions (test command, where the docs live).
- `stages/<stage>/`: what one stage of the flow writes, laid out as it sits in the mock repo. The stages are `baseline`, `proposed`, `accepted`, `designed`, `planned`, `built`, `validated` and `archived`. The `baseline` stage is the `app/`, `wiki/` and `CLAUDE.md` above, so it has no folder.
- `build-mock-repo.ps1` (and `build-mock-repo.bat`, which only calls it): builds the mock repo.

The backlog is named `habits` with initials `H1`, so story IDs look like `H1-HAB-0001`.

## Build the mock repo

From the repo root, in Windows PowerShell:

```
toolkit\sample\story-to-code\build-mock-repo.ps1 -Stage planned
```

The script builds `.scratch/mock-app/` as its own git repository on the branch `sample`, installs the toolkit into it at project scope, and runs `npm ci` inside it. It writes nothing outside that folder (or the `-Path` folder, when given), leaves `~/.claude` alone and calls no model. Start Claude inside `.scratch/mock-app/` because the story skills look for their data folder (`.plans/`) in the current folder only.

- `-Stage` is one of the eight names above. The default is `baseline`. An unknown name stops the script and lists the valid ones.
- `-Path` is the folder to build in. The default is `.scratch/mock-app`, and a relative path is taken from the repo root. The script stops, creating and deleting nothing, unless the folder lies inside the repo's `.scratch/` folder and is not `.scratch/` itself.
- `-Reset` deletes an existing target folder first. Without it the script stops and deletes nothing.
- `-Scope global` is refused.

## Restore to a stage

Run the script with `-Reset -Stage <name>`. It builds the baseline, then applies each saved stage in order up to the one named. The `built` stage holds `built.patch`, applied with `git am`, so the repo shows the commits that apply would have made.

The script also corrects one thing the rebuild changes, so archive accepts a mock repo built at `validated` with no hand fix. `git am` gives the commits new ids, so the `Reviewed commit` in `review.md` and the `Tested commit` in `validation.md` name commits no rebuilt repo holds, and archive would call them stale. After each stage's files are copied, the script sets any such line under `.plans/` to `git rev-parse HEAD` and leaves every other line alone. `.plans/` is git-ignored and the archive stage adds only a wiki commit, so HEAD is the code those results describe. No stage before `built` records an id, so none is rewritten there. The script never edits a file under `stages/` or `built.patch`.

The ids are rewritten only so the rebuilt repo is accepted: the mock's results are a recorded walk, not a fresh run.

At `archived` the script first deletes the slice's folder of the earlier stages, because archive deletes the working files and the design copies and keeps its record in `slices/archived/`.

## The FigCraft file

The `designed` stage holds the sample's screens in `designs/mock-app/habits-pages.figcraft`, with the path that `designs.json` names. The `planned` stage holds a copy of each screen in the slice: a picture, a page and its structure. The screens are made up, and the file was made only for the recording. The build script and the tests only read it, so a live run changes the copy in the mock repo and never the saved file.

A live test of design or plan needs FigCraft installed and an entry for the mock repo, described below. Apply, validate and archive need neither, because they read the slice's copies.

Your own FigCraft entry reaches only your designs folder, so it cannot open a file in the mock repo. Give the mock repo its own entry in `.scratch/mock-app/.mcp.json`, which git ignores there, and limit it to the mock repo's `designs/` folder:

```
{
  "mcpServers": {
    "figcraft": {
      "command": "<path to figcraft-cli>",
      "args": ["mcp", "--headless",
        "--automation-read-root", "<mock repo>/designs",
        "--automation-write-root", "<mock repo>/designs"]
    }
  }
}
```

Start the session with `--strict-mcp-config --mcp-config .mcp.json`, so it loads this entry and not yours. `connect.mjs --where`, which the design skills run to find the designs folder, asks the `claude` command for the entry and gets yours. Set the variable `FIGCRAFT_CLAUDE` to a small script that answers `mcp get figcraft` with the mock repo's entry instead. Without it, a live design run writes into your real designs folder.

## Test an edited skill

A saved stage shows what a skill wrote on the day it was recorded, so it cannot prove an edit works. Build the stage just before the skill under test, start Claude in `.scratch/mock-app/` and run the skill live. The toolkit is installed at project scope, so reinstall an edited skill with `Install-Toolkit.ps1 -Scope project -Path .scratch/mock-app -Skill <name> -Force` after each edit (see the next paragraph for which copy a session then uses).

A global copy of a skill loads ahead of a project copy of the same name, so editing the project copy does not change what a session uses when the toolkit is also installed globally. Checked on 2026-11-12 (Claude Code 2.1.322): a marker word was put into the description of the project copy of `jois-story-explore` in a built mock repo, and a headless `claude -p --model sonnet` session started in that folder quoted the description without the marker. This agrees with Claude Code's documented order, where personal skills win over project skills. To test an edit, remove or rename the global copy first, which writes outside the project and needs your own approval, or give the skill under test a new name.

## Benchmark a model

To compare models on a stage, run `node toolkit/benchmark/run-benchmark.mjs` from the repo root. It builds the mock repo at the stage's starting point in its own folder under `.scratch/benchmark/`, runs the stage live and scores it. It has two cases: `apply`, which starts at `planned` and is scored on the build, the ticked tasks and a held-out test file curated from the tests of the reference build in `stages/built/built.patch` (only tests that use names the slice states), and `validate`, which starts at `built` with a seeded defect and is scored on the verdicts of `validation.md`. A run costs real tokens, so the runner prints the plan and an estimate and starts only with `--yes`. The [Benchmark](../../../wiki/contributing/toolkit/Benchmark.md) page explains the cases, the cost guard and the decision rule.

## Keep the stages valid

`node --test toolkit/tests/story/sample-stages.test.mjs` runs each saved stage's backlog, slice and diagrams through the toolkit's own checkers and applies `built.patch` to the baseline app, with no model. It also checks that:

- the proposed stage's `.plans/lexicon.csv` passes the lexicon rules, and `read-slice-terms.mjs` finds Habit, Streak and Best streak in the planned slice and not Focus session
- the FigCraft file and the packed pictures are intact, and the pack holds every screen of the story index
- no stage holds a claude.ai link or a machine path

Two last tests build the mock repo with `-NoInstall`, at `validated` and at `archived`, and run `scripts/check_docs.py` there. The first compares both recorded commit ids with `HEAD`, and the second checks that only the slice's record is left. Both skip, with a message, when neither `pwsh` nor `powershell` is installed.

When a skill's output format changes and this test fails, record the walk again. No other test reads `stages/`: the story-skill tests use their own hand-written fixture in `toolkit/tests/story/fixtures/habits/`, so recording again never breaks them.

## Record the walk

Recording runs the whole flow once in a mock repo and costs real model tokens, so start it on purpose and never from a script or a test.

1. Build the mock repo at `baseline`.
2. Give the mock repo its FigCraft entry (see [The FigCraft file](#the-figcraft-file)), and create the backlog the way the portal does: `.plans/habits/backlog.json` (`{"initials":"H1"}`) and an empty `.plans/habits/user-stories.csv`.
3. Run explore, propose, design, plan, apply, validate and archive for one feature from `wiki/Future-Releases.md`, and do the portal's accept step after propose. Copy each stage's files before you start the next one, because apply ticks `tasks.md` and archive deletes the working files.
4. Copy each stage's new files into `stages/<stage>/` with LF line endings, and make `git format-patch` of the code commits into `stages/built/built.patch`.
5. Update the benchmark's cases, `apply-heldout.test.ts`, `validate-defect.patch` and the expected verdicts in `validate.json`, because they name the functions and tasks of the recorded slice.

To record again from a later stage, build the mock repo at the stage before it and keep the earlier stages.

## The recorded walk

The walk built streaks (the current and the best streak of a habit). The `proposed` and `accepted` stages were recorded on 2026-11-12 with Claude Code 2.1.322, and every stage from `designed` on was recorded on 2027-01-02 with Claude Code 2.1.358 and FigCraft 0.21.0. Both used Sonnet and ran headless (`claude -p --model sonnet --output-format json`, one call per stage), because no person was at the keyboard. That changed these things:

- **Answers given up front.** The prompts held the agreed stories, the design corrections and the plan answers, and said to take the recommended option wherever a command would ask the user. A headless session cannot answer `AskUserQuestion`.
- **Skills read by path.** The sessions ran with `--disable-slash-commands`, so the prompts named the project copies of the skill and command files to follow. The flag also stops agents from loading the skills their own files name, so the prompts told the reviewers to read `jois-design-ui-principles` by path. Without that, the visual reviewer reports that it could not check.
- **A smaller review.** Apply's review used one `jois-worker` agent in place of the built-in code review, which is a skill. `review.md` says so.
- **Accept is scripted.** The portal's Accept all button was replaced by `acceptProposed` and `serializeBacklog` from `viewer/shared`, the same functions the portal calls.
- **The proposals file was rebuilt.** Accept emptied it before it was copied, so `stages/proposed/.plans/habits/user-stories/proposals.csv` is rebuilt from what the propose run printed.

Two things were not recorded in the walk. The propose run wrote no lexicon, so `stages/proposed/.plans/lexicon.csv`, the data folder's lexicon that every backlog shares, was written by hand on 2026-12-11: Habit, Streak, Best streak (part of Streak) and Focus session, with the Avoid column empty. The streaks slice's stories use the first three and not Focus session, which lets a run of archive show that it adds only the terms a slice uses. The context map in the `planned` stage is kept from the walk of 2026-11-12, because the plan run of 2027-01-02 was told that none was wanted.

What the walk showed, so a rerun does not hit it again:

- A project needs `scripts/check_docs.py` before archive works. The build script copies it, with `build_wiki.py`, from the docs templates, as `/jois-init:docs` would.
- Validation and review record the commit they ran at. Archive refuses a validation older than the code, so a commit that changes anything outside `wiki/` after validate means validating again.
- The category list in the built page shows the browser's own arrow, where the drawn screens show a small triangle. No task covers it, so no claim failed on it.

## Cost of the recorded walk

The stages from design to archive cost at most $9.04, from `total_cost_usd` in each call's JSON (the figure `/cost` shows is not available headless). Explore and propose cost $0.68 in the earlier walk.

| Stage | Cost | Note |
| --- | --- | --- |
| Explore | $0.22 | 2026-11-12, writes nothing |
| Propose | $0.20 + $0.26 | 2026-11-12, the first try found no backlog file |
| Design | $1.62 + $2.49 | four screens and one review round; the second call resumed the first, and its figure may include it |
| Plan | $1.84 | the slice, the packed screens, the freeze and verify |
| Apply | $1.56 | six tasks, the review with no fix round, the test task |
| Validate | $0.87 | eight claims, five of them on the page |
| Archive | $0.66 | the wiki pages, the glossary and the record |

A live test of `/jois-git:write-issue` up to its draft, which zips the same screens, cost $0.34 more. It writes nothing a stage holds.
