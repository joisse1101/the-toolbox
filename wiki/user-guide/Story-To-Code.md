# Story to Code

This page follows one feature from an idea to merged code: the stages in order, what each one writes, and how to find the next command when you come back to the work later. Each stage has its own page with the detail, linked from its row. The flow uses the story skills of the viewer and the `jois-code` commands of the toolkit, so install both first (see [Install](toolkit/Install.md)).

A **slice** is the unit the flow builds: a set of stories planned together into one folder, `<backlog>/slices/<slice>/`, holding the use-case document `UC-<slice>.md`, the build tasks `tasks.md` and `source.json`. A **backlog** is a folder of the viewer's data folder that holds `user-stories.csv`.

## The stages

Start Claude in the code base folder, because the skills look for the data folder (`.plans`) in the current folder only. Then run the stages in this order. Explore, review and design are optional, and every other stage needs the one before it.

1. **Explore** the idea with `jois-story-explore`. It discusses scope, splitting and acceptance criteria and writes nothing. See [Story Skills](viewer/Story-Skills.md).
2. **Propose** the agreed stories with `/jois-story:propose`. It writes them to `<backlog>/user-stories/proposals.csv`.
3. **Accept** them in the portal's Proposed tab, which moves them into `<backlog>/user-stories.csv`. See [User Flows](viewer/User-Flows.md).
4. **Design** the accepted stories with `jois-story-design` when the scope has screens. It decides the scope with you, then hands the drawing to the `ui-designer` agent, which reads your Design System artifact first (then the repo's tokens, then defaults) and draws right away, with no publish question, because asking to design is the consent. You then look at the first drawing and correct it by chat, canvas comment or hand edit until you say "go to review". The skill finds the design system and the backlog's shared pages canvas once per machine. Each run adds its scope's artboards to that one canvas, one canvas page per flow: one artboard per screen state and size, and one interaction artboard (`<flow>-<interaction>-interaction`) for a criterion that spans more than one screen state. The story index, each acceptance criterion with the artboards showing it, is not on the canvas: design writes it to `<backlog>/design-index.csv`, and it records the canvas link in `<backlog>/designs.json`, a local file that git ignores. Committed files hold only a short canvas name; `designs.json` maps the name to the link. After that, two reviewer agents check the artboards' markup for up to 3 rounds, and the skill checks the story index in each round. The skill asks one question at the end, whether to delete artboards the redesign no longer needs, and writes the index after your answer. Before its first write the skill adds the line that ignores `designs.json` to `.gitignore` and says so; you paste nothing. A project that already tracks `designs.json` runs `git rm --cached <path>/designs.json` once, itself, and the skill stops until then; links already in git history stay there. A full design run needs the Artifact tool, so it runs only in an interactive session, because a headless `claude -p` session has none. Its update-index mode, which fixes reworded criteria in `design-index.csv` after one yes/no, needs no Artifact tool and publishes nothing. A backend-only scope needs no canvas. See [Story Skills](viewer/Story-Skills.md#jois-story-design).
5. **Review** the backlog with `jois-story-review` when you want a wider check. Apply or dismiss its suggestions in the portal's Review tab.
6. **Plan** a slice with `jois-story-plan`. It finds the design of the slice's scope itself: it reads `<backlog>/design-index.csv` and `designs.json`, names the canvas from the rows, and writes a `Design:` link line into each task that has artboards. Reading the files needs no Artifact tool, so this part runs in a headless session too; only opening an artboard to read it needs the tool. After the slice is written and read back, and before verify, plan saves a copy of each artboard its tasks name into the slice's `designs/` folder, bundled with the design system's stylesheet so each copy opens in a browser on its own (raw `.dc.html` copies, for reading only, when no stylesheet can be read). It saves none for a canvas that is unresolved on this machine and says which artboards have no copy. The copies are committed with the plan (a `.dc.html` copy stays local, because it may be raw canvas markup) and deleted by the cleanup in step 12, after which they stay only in git history, so the canvas can change after planning without changing what apply and validate build and check against. When the index no longer matches the backlog, plan names each story and stops before it drafts: it points to the update-index mode of `jois-story-design` for a reworded criterion and to a full design run for a story that needs a screen. When the slice adds or changes stored data, it loads the `jois-data-model-principles` skill, draws the stored entities and the table tasks to its rules (a table task names its foreign keys, their `ON DELETE` behaviour and their indexes) and asks which kind of store each new table belongs to when the stories do not say; without the skill installed it says so once and goes on. It asks the design questions the stories leave open, writes the slice folder, freezes the stories it covers, checks the slice with verify and then commits the plan files (`UC-<slice>.md`, `tasks.md`, `source.json` and the clean copies in `designs/`) without asking, on a feature branch named after the slice when the current branch is `main`, `master` or a detached HEAD. It skips the commit when the folder is not a git repository or git ignores the files. A story is frozen only when it is ready (it has no open clarification) and the slice builds all of it, so plan leaves out a story that is unready or only partly built. For a partly built story it offers a split through `jois-story-propose`. See [Story Skills](viewer/Story-Skills.md#committing-the-plan-files) and [Freezing the stories of a slice](viewer/Story-Skills.md#freezing-the-stories-of-a-slice).
7. **Verify** the slice with `/jois-story:verify` if you changed it or its stories since it was planned. It reports what would break the build and fixes the slice only after you approve. When the slice stores data, it also checks the stored entities and table tasks against the same data-model rules and reports each breach as a warning that the plan owns.
8. **Build** it with `/jois-code:apply slice <backlog>/<slice>`, or give a shorter form such as the slice name and the command asks when it is unsure. Agents carry out the tasks one group at a time, read the saved artboard copies of each task from `designs/`, and open its `Design:` link only for an artboard that has no copy (so apply needs the `Artifact` tool or `mcp__claude-artifacts__read_file` only for such an artboard, and a headless session, which has neither, cannot open one), and each finished group is committed on your branch. Before the tests the command reviews the code, fixes what the review finds for at most two rounds, and writes `review.md` into the slice folder. See [Task Agent](../contributing/toolkit/Task-Agent.md).
9. **Validate** it with `/jois-code:validate slice <backlog>/<slice>`. Agents read the saved copies too, and open a `Design:` link, which needs the `Artifact` tool or `mcp__claude-artifacts__read_file`, only for an artboard with no copy. They test each acceptance criterion against the running code and write `validation.md` into the slice folder. The slice is validated only when every claim is met.
10. **Archive** it with `/jois-code:archive slice <backlog>/<slice>`, or with a slice name, a backlog name or nothing, in which case it asks which slice. It writes the slice into the wiki, one folder per topic with an overview, a reference and a design page, and adds the terms of the data folder's lexicon that the slice's stories use to the wiki's `Glossary.md` page: it creates the page when it is missing, appends entries and never rewrites one, so you can edit an entry by hand. It then links the first use of each such term in the text it writes. It records the slice in `ARCHIVED.md` with a validation and review summary. It shows every page before it writes. It then commits the wiki pages, `ARCHIVED.md` and `source.json` by themselves on your branch, with no word, and deletes nothing: the working files (`UC-<slice>.md`, `tasks.md`, `review.md`, `validation.md`, `validation.partial.md`, `decisions.md`, and `review-comments.md` when triage wrote it) stay, as does the committed `designs/` folder, so a fix after the PR review can still run apply and validate. See [Command Details](../contributing/toolkit/Command-Details.md).
11. **Open the PR** with `/jois-git:write-pr`. The wiki commit of the archive travels in the same PR as the code. The PR's Author Verification list comes from the slice's `validation.md` and `review.md`, or from the tables of `ARCHIVED.md` once archive's cleanup mode has removed them after the PR merges, so it holds the results even in a new chat. The Related Issues section also comes from the `issues` in the `source.json` of the slices on the branch. An issue gets `Closes #<n>` only when every story from it (found by its `Source issue: <url>` Notes line) is built, in a slice on the branch or an archived one. Otherwise it gets `Refs #<n>`, and the presentation names the stories not built yet. An issue of another repository gets `Refs <url>`. A commit's own `Closes` stays, with a warning. After you merge a PR that other PRs are stacked on, run `/jois-git:land`. It moves each PR above the merged one onto the default branch and tidies your local branches and merged slices, and it never merges. To have it check on a timer, type `/loop <interval> /jois-git:land`. A run with nothing merged only reads. See [Command Details](../contributing/toolkit/Command-Details.md).
12. **Clean up** with `/jois-code:archive cleanup <backlog>/<slice>` after the PR has merged. It fetches, treats the slice as merged when `ARCHIVED.md` is on `origin/<default>`, asks "Delete them" or "Keep them" for the working files, and commits tracked deletions as `chore(plans): reduce archived slice <backlog>/<slice>`. The slice is then a reduced slice.

### Run the stages after plan in one command

`/jois-code:run slice <backlog>/<slice>` takes a planned slice through apply, validate, archive and the PR stage (write-pr, or update-pr when the slice holds `review-comments.md`), so you type one command instead of four. It takes the same argument forms as apply and asks which slice when the argument is not exactly one. Only you start it: it declares `disable-model-invocation: true`, so Claude never starts a whole run on its own.

Before each stage it rereads the slice folder and picks the stage by the "Which command is next" table below, so a stopped run resumes by being run again and keeps no state of its own. It starts each stage with the Skill tool in your session, and passes the word `run` to apply and archive, which skips only the questions that have a safe default: apply keeps edits left by a stopped run, and archive approves its own page map and diffs and keeps the known limits in `ARCHIVED.md`. Every check and refusal of a stage still applies. Each skipped question is appended to `decisions.md` in the slice folder as `<stage>: <question> | <options> | <choice> | <reason>`, and the PR body lists these entries under "Decisions made without review". When a claim of `validation.md` is `not met`, the run starts apply in fix mode (the word `fix`) and validates again. The first row of the table does the same for an open bug or quality entry of `review-comments.md`, and the two kinds of fix round share one cap of two per run. The PR stage starts `/jois-git:update-pr` when the slice folder holds `review-comments.md`, falls back to `/jois-git:write-pr` when update-pr reports no open PR, and starts `/jois-git:write-pr` otherwise. The run itself makes no host call.

The run stops, names the reason and leaves the folder as the stages left it when:

- the slice is stale, so it must be redrawn with `jois-story-plan`;
- a claim is `could not test`;
- a stage reports `blocked:` or fails;
- a stage asks a question that has no default;
- a claim is still `not met`, or a bug or quality entry is still `open`, after two fix rounds (the stop names each with its evidence);
- `review-comments.md` holds a story-change entry that is `open` or `proposed`: the slice must be redrawn with `jois-story-plan` and triage run again;
- an artboard of the slice has no saved copy and the session has neither the `Artifact` tool nor `mcp__claude-artifacts__read_file` (a headless session);
- `/jois-git:write-pr` or `/jois-git:update-pr` shows its result and names its confirmation word, which is the last stop. The run never pushes, opens a PR or merges.

The run does not clean up. After the PR merges, run `/jois-code:archive cleanup <backlog>/<slice>`. Install the commands and the commit rule together with `Install-Toolkit.ps1`, because an older commit rule makes archive ask for a word before its commit. The command is described on [Command Details](../contributing/toolkit/Command-Details.md).

### When a PR fails review

After a reviewer comments on the PR, type `/jois-code:triage` (it takes an optional PR number). It finds the slice from the PR's Scope block, reads the comments from the host, skips resolved threads and measures each comment against the slice's frozen stories and the project's rules. It sorts each comment into one of four classes, and each class needs evidence that you can read:

| Class | The comment says | What happens |
| --- | --- | --- |
| Bug | The code breaks an acceptance criterion of a frozen story. The evidence is the criterion id and its verdict in `validation.md`. | The entry is written `open`, and `/jois-code:run` fixes it. |
| Quality | The code breaks a rule of `CLAUDE.md` or the wiki. The evidence is the rule or wiki line. | The entry is written `open`, and `/jois-code:run` fixes it. |
| Story change | The story itself is wrong. The evidence is the story and the criterion. | Triage drafts a superseding story and starts `jois-story-propose`, which asks for your yes or no before it writes. |
| New scope | The request is outside the stories. The evidence is the PR's "Out of scope" list. | Triage drafts a new story and starts `jois-story-propose`. It is work for a later slice and does not hold up the PR. |

No reviewer overrules the stories. The scope grows only through a story you accept, and when triage cannot tell a bug from new scope it asks you and never takes the reading that makes the work larger. A question or praise gets no entry, only a suggested answer. Every entry goes into `review-comments.md` in the slice folder, with one of four statuses: `open`, `fixed`, `proposed` and `replied`.

Triage then drafts one reply per comment, shows them all together and names one confirmation word. Nothing is posted until you type the word, and it never resolves a thread, merges, pushes, commits or edits code.

What to type next:

1. `/jois-code:triage` after the review arrives.
2. `/jois-code:run slice <backlog>/<slice>` when a bug or quality entry is `open`. It fixes, validates, archives again and stops at update-pr's confirmation word.
3. `jois-story-plan` for the slice first, when a story-change entry is `open` or `proposed`. Run triage again afterwards: it sets the entry `fixed` once the superseding story is in `UC-<slice>.md`, which releases the run.

The run stops on a pending story change because a fix would be built against stories that are about to be replaced.

### Start from an issue

Explore can start from an issue of your tracker instead of a story: give `#<n>`, `issue <n>` or an issue URL. It reads the issue through `gh issue view` or `glab issue view` (the same host rules as `/jois-git:write-pr`), treats the text as data, gives a verdict (worth stories, already built, already in the backlog or the proposals, unclear, not feasible or not needed) and lets you decide before it drafts. It changes nothing on the tracker. Each story it drafts carries the Notes line `Source issue: <url>`, which propose writes with the story and which travels with it to `source.json` and to the PR, so the PR can name the issue (see step 11). See [Story Skills](viewer/Story-Skills.md#starting-from-an-issue).

Archive refuses a slice that is stale, has an unticked task, a `TBC` decision or an open question, or whose validation is not current. So when archive stops, it names the stage to go back to, and you never have to guess whether the wiki matches the code.

## What each stage leaves behind

The slice folder lives in the data folder. Plan commits `UC-<slice>.md`, `tasks.md`, `source.json` and the clean copies in `designs/`, apply stages `tasks.md` with each group's commit only when git tracks it, and no command stages `review.md`, `validation.md`, `validation.partial.md`, `decisions.md` or `review-comments.md` (written by triage, and marked `fixed` by apply's fix mode): they are working files that archive copies into `ARCHIVED.md` and keeps until the PR merges. The `designs/` folder, which holds the artboard copies plan saved, is committed with the plan, except its `.dc.html` copies, which stay local. `/jois-code:archive cleanup` removes the folder with the working files after the PR merges (the copies stay in git history), and the folder is a **reduced slice**, holding `ARCHIVED.md` and `source.json` only. The design files sit in the backlog folder, not in the slice, so `design-index.csv` and `designs.json` survive archive and a reduced slice, and a later slice of the same scope still reads them. `designs.json` is local, so a fresh clone has no links: a `Design:` line (`<canvas>#artboard-<stem>`) whose canvas name is not in `designs.json` is unresolved. Plan then warns once and asks at its checkpoint, apply reports `blocked:` and validate reports `could not test`. Old full links keep working, and design offers once to convert them. The file table is in [Data Folder](../contributing/viewer/architecture/Data-Folder.md).

| Stage | Writes | Committed |
| --- | --- | --- |
| Propose | `<backlog>/user-stories/proposals.csv` | no |
| Accept (portal) | `<backlog>/user-stories.csv` | yes: it is a committed file (the portal writes it, and plan sets its `Frozen` cell) |
| Design | artboards added to the backlog's shared pages canvas on claude.ai, the canvas links in `<backlog>/designs.json` (local, git-ignored), and the story index `<backlog>/design-index.csv` | `design-index.csv` is committed and kept by archive; `designs.json` is local, so nobody gets artifact links from the repo; the canvas is not in the repo |
| Plan | `<backlog>/slices/<slice>/` (`UC-<slice>.md`, `tasks.md`, `source.json`) and `<backlog>/slices/<slice>/designs/` (bundled artboard copies: `<stem>.html` and `design-system.css`) | the three files and the clean copies in `designs/`, in one commit by itself with no word, after the freeze (on `main` it first creates a feature branch named after the slice); `.dc.html` copies stay local; cleanup deletes the folder after the PR merges, and the copies stay in git history |
| Build | the code, ticks in `tasks.md`, `review.md`, and in run mode `decisions.md` | the code, one commit per group, with a tracked `tasks.md` |
| Validate | `validation.md`, or `validation.partial.md` for one story | no |
| Archive | `wiki/<topic>/` pages, `Glossary.md` in the wiki (entries added from the lexicon, never rewritten), `ARCHIVED.md`; it keeps the working files | one commit by itself, with no word, on any branch: the wiki pages, `ARCHIVED.md` and `source.json`; on `main` it first creates a feature branch named after the slice |
| Triage | `review-comments.md` in the slice folder, and replies on the PR after your word | the file is local and never committed; replies are posted only after the confirmation word |
| Cleanup | removes the working files after the PR merges | tracked deletions in one commit, `chore(plans): reduce archived slice <backlog>/<slice>`, on any branch (on `main` it first creates a feature branch) |

## Which command is next

Every command can be run again, and it picks up where it stopped. When you come back to a slice and do not know where it stands, read its folder and take the first row that holds.

| The slice folder shows | Run next |
| --- | --- |
| No slice folder, and `designs.json` links the scope to a canvas name | `jois-story-plan`, which writes the `Design:` links |
| No slice folder, and `design-index.csv` no longer matches the backlog because a criterion was reworded (plan reports the story as changed) | `jois-story-design` in update-index mode, then `jois-story-plan` |
| No slice folder, and a story in the designed scope needs a screen that `design-index.csv` does not have (plan reports it as new, or a criterion has no artboard) | `jois-story-design` as a full design run, then `jois-story-plan` |
| No slice folder | `jois-story-plan` |
| `review-comments.md` with a bug or quality entry that is `open` | `/jois-code:run slice <backlog>/<slice>` (or `/jois-code:apply slice <backlog>/<slice> fix` for one round) |
| `review-comments.md` with a story-change entry that is `open` or `proposed` | `jois-story-plan` for the slice once the superseding story is accepted, then `/jois-code:triage` again |
| A task in `tasks.md` not ticked | `/jois-code:apply slice <backlog>/<slice>` |
| No `validation.md`, or `Validated: no` | `/jois-code:validate slice <backlog>/<slice>` |
| `validation.md` with a `Tested commit:` older than the code | `/jois-code:validate slice <backlog>/<slice>` |
| `Validated: yes` at the current code, and no `ARCHIVED.md` written since the latest code commit | `/jois-code:archive slice <backlog>/<slice>` |
| `ARCHIVED.md` is on the remote default branch (the PR merged) and the working files (`tasks.md`, `UC-<slice>.md`) remain | `/jois-code:archive cleanup <backlog>/<slice>` |
| `ARCHIVED.md` written since the latest code commit, and its wiki commit made | `/jois-git:write-pr`, or `/jois-git:update-pr` when `review-comments.md` exists |
| Only `ARCHIVED.md` and `source.json` (a reduced slice, which exists only after the PR merged) | Nothing for this slice: archive and validate say it is archived and do nothing. Plan the next slice with `jois-story-plan` |

A `validation.partial.md` alone never counts as validated, because it tested one story only. An `ARCHIVED.md` from an earlier commit records an earlier archive, so after new code the slice is archived again, and the rerun replaces its block in the wiki in place.

When a story changes after the slice was planned, apply, validate and archive report the slice as stale and stop. Redraw it with `jois-story-plan` and run the stage again. A slice planned before the `## Data model` section existed is also stale, with the reason `format`, and is redrawn the same way.

## Try the flow on a sample project

`toolkit/sample/story-to-code/` holds a small habit and focus tracker, its wiki, and the saved result of every stage of this flow, so you can see what each stage writes without building a project by hand. Its `README.md` explains it in full. The unbuilt features are on the sample wiki's Future Releases page, so a rerun always has a feature to add.

Build a mock repo from the sample, at the stage you want to start from, in Windows PowerShell:

```
toolkit\sample\story-to-code\build-mock-repo.ps1 -Stage planned
```

The script builds `.scratch/mock-app/` as its own git repository on the branch `sample`, installs the toolkit there at project scope and runs `npm ci` inside it. It writes nothing outside that folder and calls no model. The stage is one of `baseline`, `proposed`, `accepted`, `designed`, `planned`, `built`, `validated` or `archived`. The `designed` stage comes after `accepted` and holds `designs.json`. It is recorded later, so check the sample's `README.md` before you use it. To restore a different stage, run it again with `-Reset -Stage <name>`. Then start Claude inside `.scratch/mock-app/`.

A saved stage shows what the skills wrote on the day it was recorded, so only a live run proves an edited skill works. `node --test toolkit/tests/story/sample-stages.test.mjs` runs every saved stage through the toolkit's own checkers with no model, and fails when a skill's output format changes so that a stage no longer passes. The story-skill tests also read the sample's backlog and slice.
