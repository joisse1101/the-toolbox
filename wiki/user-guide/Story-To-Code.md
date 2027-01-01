# Story to Code

This page follows one feature from an idea to merged code: the stages in order, what each one writes, and how to find the next command when you come back to the work later. Each stage has its own page with the detail, linked from its row. The flow uses the story skills of the viewer and the `jois-code` commands of the toolkit, so install both first (see [Install](toolkit/Install.md)).

A **slice** is the unit the flow builds: a set of stories planned together into one folder, `<backlog>/slices/<slice>/`, holding the use-case document `UC-<slice>.md`, the build tasks `tasks.md` and `source.json`. Once archive has reduced a slice to its record, it moves the folder to `<backlog>/slices/archived/<slice>/`, so `slices/` lists only open work. A **backlog** is a folder of the viewer's data folder that holds `user-stories.csv`.

## The stages

Start Claude in the code base folder, because the skills look for the data folder (`.plans`) in the current folder only. Then run the stages in this order. Explore and review are optional. Design is needed for every story in scope unless the story is marked "No design needed" in the portal's Editor, and every other stage needs the one before it.

1. **Explore** the idea with `jois-story-explore`. It discusses scope, splitting and acceptance criteria and writes nothing. See [Story Skills](viewer/Story-Skills.md).
2. **Propose** the agreed stories with `/jois-story:propose`. It writes them to `<backlog>/user-stories/proposals.csv`.
3. **Accept** them in the portal's Proposed tab, which moves them into `<backlog>/user-stories.csv`. See [User Flows](viewer/User-Flows.md).
4. **Design** the accepted stories with `jois-story-design`, unless every story in scope is marked "No design needed". It decides the scope with you, then hands the drawing to the `ui-designer` agent, which reads your Design System artifact first (then the repo's tokens, then defaults) and draws right away, with no publish question, because asking to design is the consent. You then look at the first drawing and correct it by chat, canvas comment or hand edit until you say "go to review". The skill finds the design system and the backlog's shared pages canvas once per machine. Each run adds its scope's artboards to that one canvas, one canvas page per flow: one artboard per screen state and size, and one interaction artboard (`<flow>-<interaction>-interaction`) for a criterion that spans more than one screen state. The story index, each acceptance criterion with the artboards showing it, is not on the canvas: design writes it to `<backlog>/design-index.csv`, and it records the canvas link in `<backlog>/designs.json`, a local file that git ignores. Committed files hold only a short canvas name; `designs.json` maps the name to the link. After that, two reviewer agents check the artboards' markup for up to 3 rounds, and the skill checks the story index in each round. The skill asks one question at the end, whether to delete artboards the redesign no longer needs, and writes the index after your answer. Before its first write the skill adds the line that ignores `designs.json` to `.gitignore` and says so; you paste nothing. A project that already tracks `designs.json` runs `git rm --cached <path>/designs.json` once, itself, and the skill stops until then; links already in git history stay there. A full design run needs the Artifact tool, so it runs only in an interactive session, because a headless `claude -p` session has none. Its update-index mode, which fixes reworded criteria in `design-index.csv` after one yes/no, needs no Artifact tool and publishes nothing. A story with nothing to draw, such as a backend-only one, needs no canvas: tick "No design needed" for it. A run can also draw the missing screens of a frozen story, because that changes the story index and not the story. As you decide and correct things, design saves them to `.scratch/plan/<backlog>/<scope>/notes.md`, with the rules the designer chose that you accepted, and no artifact link. A finished run ends by naming that file and printing the `/jois-story-plan` command. Start a new session in the same folder and run it there: plan then starts with an empty context and reads your decisions from the notes, which git does not share with another folder. See [Story Skills](viewer/Story-Skills.md#jois-story-design).
5. **Review** the backlog with `jois-story-review` when you want a wider check. Apply or dismiss its suggestions in the portal's Review tab.
6. **Plan** a slice with `jois-story-plan`. Right after it settles the scope, plan checks that each story's design is finished: the story is marked "No design needed", or its rows in `design-index.csv` match it and leave no criterion without the artboard it needs. When a story is not, plan names every such story with its gaps and the fix for each, prints the `/jois-story-design` command and stops, before it asks for a canvas export or reads the sources. It finds the design of the slice's scope itself: it reads `<backlog>/design-index.csv` and `designs.json`, names the canvas from the rows, and writes a `Design:` link line into each task that has artboards. Reading the files needs no Artifact tool, so this part runs in a headless session too; only opening an artboard to read it needs the tool. For those screens plan asks you to export the canvas (reload it, then Share > Export > Entire project) and save the zip in a folder under `.scratch/` that it names. It asks again only when a screen it needs changed since that export, and you can plan without one. It checks the screens before the design checkpoint and names any problem there and before the yes. After your yes it saves the screens the tasks name into the slice's `designs/<canvas>/` folder and commits them with the plan, incomplete ones included, and archive deletes them in step 10 after a local backup. An older `.gitignore` block needs no change for these folders; when git does ignore a screen, plan prints the line to change. A slice planned earlier keeps its old copies until a redraw. See [Design screens and the canvas export](viewer/Story-Skills.md#design-screens-and-the-canvas-export). Because the copies are saved, the canvas can change after planning without changing what apply and validate build and check against. When the index no longer matches the backlog, plan stops in the same way: it points to the update-index mode of `jois-story-design` for a reworded criterion and to a full design run for a story that needs a screen. A design gap of a story that is already frozen does not stop it and is named as a warning. When the slice adds or changes stored data, its agents load the `jois-data-model-principles` skill and draw the stored entities and the table tasks to its rules (a table task names its foreign keys, their `ON DELETE` behaviour and their indexes) and plan asks which kind of store each new table belongs to when the stories do not say; without the skill installed it says so once and goes on. It asks the design questions the stories leave open, then drafts `UC-<slice>.md` and `tasks.md` under `.scratch/plan/`. You review the slice by opening those two files, and you may edit them by hand. The reply holds their paths and a short summary, not their text. After your yes, plan writes the slice folder, checks the slice with verify, freezes the stories it covers and then commits the plan files (`UC-<slice>.md`, `tasks.md`, `source.json` and the screen copies in `designs/`) without asking, on a feature branch named after the slice when the current branch is `main`, `master` or a detached HEAD. It skips the commit when the folder is not a git repository or git ignores the files. A story is frozen only when it is ready (it has no open clarification) and the slice builds all of it, so plan leaves out a story that is unready or only partly built. For a partly built story it offers a split through `jois-story-propose`. See [Story Skills](viewer/Story-Skills.md#committing-the-plan-files) and [Freezing the stories of a slice](viewer/Story-Skills.md#freezing-the-stories-of-a-slice).
7. **Verify** the slice with `/jois-story:verify` if you changed it or its stories since it was planned. It reports what would break the build and fixes the slice only after you approve. When the slice stores data, it also checks the stored entities and table tasks against the same data-model rules and reports each breach as a warning that the plan owns.
8. **Build** it with `/jois-code:apply slice <backlog>/<slice>`, or give a shorter form such as the slice name and the command asks when it is unsure. Agents carry out the tasks one group at a time, read the saved artboard copies of each task from `designs/`, and open its `Design:` link only for an artboard that has no copy (so apply needs the `Artifact` tool or `mcp__claude-artifacts__read_file` only for such an artboard, and a headless session, which has neither, cannot open one), and each finished group is committed on your branch. Before the tests the command reviews the code, fixes what the review finds for at most two rounds, and writes `review.md` into the slice folder. See [Task Agent](../contributing/toolkit/Task-Agent.md).
9. **Validate** it with `/jois-code:validate slice <backlog>/<slice>`. Agents read the saved copies too, and open a `Design:` link, which needs the `Artifact` tool or `mcp__claude-artifacts__read_file`, only for an artboard with no copy. They test each acceptance criterion against the running code and write `validation.md` into the slice folder. The slice is validated only when every claim is met.
10. **Archive** it with `/jois-code:archive slice <backlog>/<slice>`, or with a slice name, a backlog name or nothing, in which case it asks which slice. It writes the slice into the wiki, one folder per topic with an overview, a reference and a design page, and adds the terms of the data folder's lexicon that the slice's stories use to the wiki's `Glossary.md` page: it creates the page when it is missing, appends entries and never rewrites one, so you can edit an entry by hand. It then links the first use of each such term in the text it writes. It records the slice in `ARCHIVED.md` with its scope, the decisions made without review and a validation and review summary. It shows every page before it writes. It then deletes the working files (`UC-<slice>.md`, `tasks.md`, `review.md`, `validation.md`, `validation.partial.md`, `decisions.md`, and `review-comments.md` when triage wrote it) and the `designs/` folder without asking, so the slice is a **reduced slice**, moves it to `<backlog>/slices/archived/<slice>/`, and commits the wiki pages, `ARCHIVED.md`, `source.json`, the tracked deletions and the move by themselves on your branch, with no word. When the folder cannot be moved, for example because a program holds it open, archive commits the record where it is and names the command that moves it later. It first copies the files to a backup inside git's own folder, which git never tracks or pushes, so a fix after the PR review can bring them back (see [Restore a reduced slice](#restore-a-reduced-slice)). See [Command Details](../contributing/toolkit/Command-Details.md).
11. **Open the PR** with `/jois-git:write-pr`. The wiki commit of the archive travels in the same PR as the code. When a slice or OpenSpec change of the branch is pending, which means all its tasks are ticked and it is not archived (or was archived before its latest validation or review), write-pr and `/jois-git:update-pr` offer to archive it first. You can also go on without archiving, and work with unticked tasks only gets a warning line. Because archive has removed the working files by then, the PR's scope, its "Decisions made without review" and its Author Verification list come from `ARCHIVED.md`, so it holds them even in a new chat. While the slice still holds `validation.md`, `review.md` or `UC-<slice>.md`, those are read first. The Related Issues section also comes from the `issues` in the `source.json` of the slices on the branch. An issue gets `Closes #<n>` only when every story from it (found by its `Source issue: <url>` Notes line) is built, in a slice on the branch or an archived one. Otherwise it gets `Refs #<n>`, and the presentation names the stories not built yet. An issue of another repository gets `Refs <url>`. A commit's own `Closes` stays, with a warning. After you merge a PR that other PRs are stacked on, run `/jois-git:land`. It merges the default branch into only the PR directly above the merged one and tidies your local branches, and it never merges a PR or force-pushes. A PR higher up waits until the PR below it has merged. Start the command once for a stack: it waits for each merge and runs again by itself. The watch lasts as long as the session, and ends when no open PR is left, when the host cannot be read for about half an hour, or when you say stop. `/jois-git:land once` does one run without the watch. See [Command Details](../contributing/toolkit/Command-Details.md).

    Before write-pr or update-pr shows the pull request, it rebases a branch that is behind the default branch, in your local repository, and runs the documented tests again without a question. A conflict, uncommitted changes or a failed test stops it before the confirmation word. Validation does not run again after a rebase. The results of the slice still count when the rebase changed none of its commits, and the PR body then says that the validation ran before the rebase.

### Run the stages after plan in one command

`/jois-code:run slice <backlog>/<slice>` takes a planned slice through apply, validate, archive and the PR stage (update-pr, or write-pr when the branch has no open PR), so you type one command instead of four. It takes the same argument forms as apply and asks which slice when the argument is not exactly one. Claude starts it only when you ask or from `/jois-code:take-it-away`, which starts the slice queue below for planned slices and never starts this command on a slice itself. With `--no-pr` after the slice it asks nothing and ends after archive, which is how the slice queue below runs it.

Before each stage it rereads the slice folder and picks the stage by the "Which command is next" table below, so a stopped run resumes by being run again and keeps no state of its own. It starts each stage with the Skill tool in your session, and passes the word `run` to apply and archive, which skips only the questions that have a safe default: apply keeps edits left by a stopped run, and archive approves its own page map and diffs and keeps the known limits in `ARCHIVED.md`. Every check and refusal of a stage still applies. Each skipped question is appended to `decisions.md` in the slice folder as `<stage>: <question> | <options> | <choice> | <reason>`, and the PR body lists these entries under "Decisions made without review". When a claim of `validation.md` is `not met`, the run starts apply in fix mode (the word `fix`) and validates again. The first row of the table does the same for an open bug or quality entry of `review-comments.md`, and the two kinds of fix round share one cap of two per run. After archive the slice is reduced, and the run goes to the PR stage when the tested commit in `ARCHIVED.md` is current: it starts `/jois-git:update-pr` and falls back to `/jois-git:write-pr` when update-pr reports no open PR. When code changed after that commit, the run names the restore command and starts no stage. A slice that still holds its files gets update-pr when it holds `review-comments.md`, and write-pr otherwise. The run itself makes no host call.

The run stops, names the reason and leaves the folder as the stages left it when:

- the slice is stale, so it must be redrawn with `jois-story-plan`;
- the slice is reduced and its tested commit is no longer current;
- a claim is `could not test`;
- a stage reports `blocked:` or fails;
- a stage asks a question that has no default;
- write-pr or update-pr stops on a rebase conflict, on uncommitted changes that block its rebase, or on a failed test run;
- a claim is still `not met`, or a bug or quality entry is still `open`, after two fix rounds (the stop names each with its evidence);
- `review-comments.md` holds a story-change entry that is `open` or `proposed`: the slice must be redrawn with `jois-story-plan` and triage run again;
- an artboard of the slice has no saved copy and the session has neither the `Artifact` tool nor `mcp__claude-artifacts__read_file` (a headless session);
- `/jois-git:write-pr` or `/jois-git:update-pr` shows its result and names its confirmation word, which is the last stop. The run never pushes, opens a PR or merges.

Install the commands and the commit rule together with `Install-Toolkit.ps1`, because an older commit rule makes archive ask for a word before its commit. The command is described on [Command Details](../contributing/toolkit/Command-Details.md).

### Build several slices

When several slices are planned, one command builds them one after another while you keep working:

```
/jois-code:take-it-away slices [<backlog> | <backlog>/<slice> ...]
```

It hands over to `/jois-code:run-slices`, which you can also type yourself. With no name it takes every planned slice. A slice is taken only when its plan is committed on the default branch and its files are tracked in git.

It shows the order, each branch and every open decision once, and asks only when something is open. Each slice is then built by its own fresh Claude session in a shared worktree, `.trees/slice-queue`, so your checkout stays as it is. A slice gets the branch `feat/<slice>`, which starts from the branch of the slice it needs, or from the default branch. The order comes from the `Depends on:` line that plan writes (see [Story Skills](viewer/Story-Skills.md)).

A slice that cannot finish keeps its work in a `wip` commit on its own branch. The slices that need it wait and the others go on. At the end you get a ready list and the line that opens all the pull requests, `/jois-git:write-pr stack <branch> ...`. Nothing is pushed and no pull request is opened.

`/jois-code:take-it-away slices status` prints the list at any time and changes nothing. To resume, run the command again. The steps are in [Task Recipes](toolkit/Task-Recipes.md#build-several-planned-slices) and the details in [Command Details](../contributing/toolkit/Command-Details.md).

### When a PR fails review

After a reviewer comments on the PR, type `/jois-code:triage` (it takes an optional PR number). It finds the slice from the PR's Scope block, restores the files of a reduced slice from their backup, reads the comments from the host, skips resolved threads and measures each comment against the slice's frozen stories and the project's rules. It sorts each comment into one of four classes, and each class needs evidence that you can read:

| Class | The comment says | What happens |
| --- | --- | --- |
| Bug | The code breaks an acceptance criterion of a frozen story. The evidence is the criterion id and its verdict in `validation.md`. | The entry is written `open`, and `/jois-code:run` fixes it. |
| Quality | The code breaks a rule of `CLAUDE.md` or the wiki. The evidence is the rule or wiki line. | The entry is written `open`, and `/jois-code:run` fixes it. |
| Story change | The story itself is wrong. The evidence is the story and the criterion. | Triage drafts a superseding story and starts `jois-story-propose`, which asks for your yes or no before it writes. |
| New scope | The request is outside the stories. The evidence is the PR's "Out of scope" list. | Triage drafts a new story and starts `jois-story-propose`. It is work for a later slice and does not hold up the PR. |

No reviewer overrules the stories. The scope grows only through a story you accept, and when triage cannot tell a bug from new scope it asks you and never takes the reading that makes the work larger. A question or praise gets no entry, only a suggested answer. Every entry goes into `review-comments.md` in the slice folder, with one of four statuses: `open`, `fixed`, `proposed` and `replied`.

Triage then drafts one reply per comment, shows them all together and names one confirmation word. Nothing is posted until you type the word, and it never resolves a thread, merges, pushes, commits or edits code.

When triage restored the slice and no entry is `open` or `proposed` and no reply waits for your word, it removes the files again, after backing them up, and moves the slice back to `slices/archived/<slice>/`. Otherwise it keeps them for the fix, and the next archive removes them and moves the slice. Without a backup, such as on another machine, triage says the working files are gone and writes nothing.

What to type next:

1. `/jois-code:triage` after the review arrives.
2. `/jois-code:run slice <backlog>/<slice>` when a bug or quality entry is `open`. It fixes, validates, archives again and stops at update-pr's confirmation word.
3. `jois-story-plan` for the slice first, when a story-change entry is `open` or `proposed`. Run triage again afterwards: it sets the entry `fixed` once the superseding story is in `UC-<slice>.md`, which releases the run.

The run stops on a pending story change because a fix would be built against stories that are about to be replaced.

### Restore a reduced slice

Only triage restores on its own. To fix something before anyone has commented on the PR, restore the files yourself from the project root, then run apply, validate and archive again:

```
node <jois-story-plan folder>/remove-working-files.mjs <backlog> <slice> --restore
```

The `<jois-story-plan folder>` is where the skill is installed, such as `~/.claude/skills/jois-story-plan`. A restore first moves a slice in `slices/archived/<slice>/` back to `slices/<slice>/`, because it is open work again. Planning an archived slice again with `jois-story-plan` moves it back too. A restore writes only the files that are missing, so it never overwrites a redrawn plan. The backup is in git's common folder, so every worktree shares it, but a new clone or another machine does not have it.

A slice archived by an earlier version of archive still has its working files. Delete them once with the same command without `--restore`, which backs them up first.

### Move slices archived earlier

A slice that an earlier version archived stays in `slices/<slice>/` and keeps working there. To move those records to `slices/archived/<slice>/`, do these steps once in each project:

1. Reinstall the `jois-story-plan` skill and the `jois-code` and `jois-git` commands with `Install-Toolkit.ps1`. An older plan skill lists `archived` as a broken slice, so reinstall before you move anything.
2. Print the new block with `node <jois-story-plan folder>/print-gitignore.mjs` from the project root, and replace the planner block in `.gitignore` with it. The older block hides the records at the new place, so the move leaves them where they are.
3. Run `node <jois-story-plan folder>/move-archived-slices.mjs <backlog> --check` to see what would move, then run it without `--check` and commit the result yourself.

The script moves only a slice that holds `ARCHIVED.md` and no working file, and prints a reason for each one it leaves.

### Start from an issue

Explore can start from an issue of your tracker instead of a story: give `#<n>`, `issue <n>` or an issue URL. It reads the issue through `gh issue view` or `glab issue view` (the same host rules as `/jois-git:write-pr`), treats the text as data, gives a verdict (worth stories, already built, already in the backlog or the proposals, unclear, not feasible or not needed) and lets you decide before it drafts. It changes nothing on the tracker. Each story it drafts carries the Notes line `Source issue: <url>`, which propose writes with the story and which travels with it to `source.json` and to the PR, so the PR can name the issue (see step 11). See [Story Skills](viewer/Story-Skills.md#starting-from-an-issue).

Archive refuses a slice that is stale, has an unticked task, a `TBC` decision or an open question that `decisions.md` does not answer (an answer is a line you gave before a run), or whose validation is not current. So when archive stops, it names the stage to go back to, and you never have to guess whether the wiki matches the code.

## What each stage leaves behind

The slice folder lives in the data folder. Plan commits `UC-<slice>.md`, `tasks.md`, `source.json` and the screen copies in `designs/`, apply stages `tasks.md` with each group's commit only when git tracks it, and no command stages `review.md`, `validation.md`, `validation.partial.md`, `decisions.md` or `review-comments.md` (written by triage, and marked `fixed` by apply's fix mode): they are working files that archive records in `ARCHIVED.md` and then removes. The `designs/` folder, which holds the screen copies plan saved, is committed with the plan. `/jois-code:archive` removes the folder with the working files after backing them up, and the slice folder is then a **reduced slice**, holding `ARCHIVED.md` and `source.json` (and any file of your own), in `<backlog>/slices/archived/<slice>/`. The design files sit in the backlog folder, not in the slice, so `design-index.csv` and `designs.json` survive archive and a reduced slice, and a later slice of the same scope still reads them. `designs.json` is local, so a fresh clone has no links: a `Design:` line (`<canvas>#artboard-<stem>`) whose canvas name is not in `designs.json` is unresolved. Plan then warns once and asks at its checkpoint, apply reports `blocked:` and validate reports `could not test`. Old full links keep working, and design offers once to convert them. The file table is in [Data Folder](../contributing/viewer/architecture/Data-Folder.md).

| Stage | Writes | Committed |
| --- | --- | --- |
| Propose | `<backlog>/user-stories/proposals.csv` | no |
| Accept (portal) | `<backlog>/user-stories.csv` | yes: it is a committed file (the portal writes it, and plan sets its `Frozen` cell) |
| Design | artboards added to the backlog's shared pages canvas on claude.ai, the canvas links in `<backlog>/designs.json` (local, git-ignored), and the story index `<backlog>/design-index.csv` | `design-index.csv` is committed and kept by archive; `designs.json` is local, so nobody gets artifact links from the repo; the canvas is not in the repo |
| Plan | `<backlog>/slices/<slice>/` (`UC-<slice>.md`, `tasks.md`, `source.json`) and `<backlog>/slices/<slice>/designs/<canvas>/` (the `<stem>.dc.html` screens from the canvas export, the files they load, the runtime and `pack.json`) | the three files and the packed screens, in one commit by itself with no word, after the freeze (on `main` it first creates a feature branch named after the slice); no copy is committed when git ignores one; archive deletes the folder after backing it up |
| Build | the code, ticks in `tasks.md`, `review.md`, and in run mode `decisions.md` | the code, one commit per group, with a tracked `tasks.md` |
| Validate | `validation.md`, or `validation.partial.md` for one story | no |
| Archive | `wiki/<topic>/` pages, `Glossary.md` in the wiki (entries added from the lexicon, never rewritten), `ARCHIVED.md`; it backs up and deletes the working files and `designs/` | one commit by itself, with no word, on any branch: the wiki pages, `ARCHIVED.md`, `source.json`, the tracked deletions and the move to `slices/archived/<slice>/`; on `main` it first creates a feature branch named after the slice |
| Triage | `review-comments.md` in the slice folder, and replies on the PR after your word | the file is local and never committed; replies are posted only after the confirmation word |

## Which command is next

To choose which stories to work on next, filter the [Stories tab by Status](viewer/Viewer-Guide.md#filtering-by-status): Not started and Design in progress are what to design, Design complete and No design needed are what to plan, and Planned is what to build. A Not started story that has no screens needs the "No design needed" tick before it can be planned. A Planned story with a warning has [gaps in its design](viewer/Viewer-Guide.md), which a design run can fill. The rest of this section is about one slice that already exists or is being planned.

Every command can be run again, and it picks up where it stopped. When you come back to a slice and do not know where it stands, read its folder and take the first row that holds. The folder is `<backlog>/slices/<slice>/`, or `<backlog>/slices/archived/<slice>/` once archive has moved it, so look in both places before you conclude that there is no slice folder.

| The slice folder shows | Run next |
| --- | --- |
| No slice folder, and `design-index.csv` no longer matches the backlog because a criterion was reworded (plan reports the story as changed) | `jois-story-design` in update-index mode, then `jois-story-plan` |
| No slice folder, and a story in scope that is not frozen has no design, has a criterion without the artboard it needs, or is new to the designed scope (plan names it and stops) | `jois-story-design` as a full design run, or tick "No design needed" for a story with nothing to draw, then `jois-story-plan` |
| No slice folder, and every story in scope has a finished design, is marked "No design needed" or is frozen | `jois-story-plan`, which writes the `Design:` links |
| `review-comments.md` with a bug or quality entry that is `open` | `/jois-code:run slice <backlog>/<slice>` (or `/jois-code:apply slice <backlog>/<slice> fix` for one round) |
| `review-comments.md` with a story-change entry that is `open` or `proposed` | `jois-story-plan` for the slice once the superseding story is accepted, then `/jois-code:triage` again |
| A task in `tasks.md` not ticked | `/jois-code:apply slice <backlog>/<slice>` |
| No `validation.md`, or `Validated: no` | `/jois-code:validate slice <backlog>/<slice>` |
| `validation.md` with a `Tested commit:` that is no longer current (see below the table) | `/jois-code:validate slice <backlog>/<slice>` |
| `Validated: yes` at a current commit, and no `ARCHIVED.md` written since the latest code commit | `/jois-code:archive slice <backlog>/<slice>` |
| `ARCHIVED.md` written since the latest code commit, and its wiki commit made | `/jois-git:write-pr`, or `/jois-git:update-pr` when `review-comments.md` exists |
| `ARCHIVED.md` and no `tasks.md` (a reduced slice), with a current `Tested commit` | `/jois-git:update-pr`, or `/jois-git:write-pr` when the branch has no open PR |
| A reduced slice with code changed after its `Tested commit` | [Restore it](#restore-a-reduced-slice), then validate and archive again. When the PR has merged, plan the next slice with `jois-story-plan` |

`validation.md` and `review.md` each record the commit they were made at. That record stays **current** after later commits that change no code: commits that change only pages under `wiki/`, the root `CLAUDE.md`, or the slice's own `ARCHIVED.md`, `source.json` or `tasks.md`, such as a commit that only ticks tasks, and commits that delete the slice's working files or `designs/` copies, such as archive's commit. A change to anything else, including an edit to a `designs/` copy or to a working file other than `tasks.md`, makes the record out of date, including a `CLAUDE.md` in a subfolder and the `tasks.md` of another slice or of an OpenSpec change. A record whose commit is not in the history of the newest commit is out of date too. Apply, run, archive, write-pr and update-pr all use this rule.

run, write-pr and update-pr add one case, because the PR stage may rebase the branch. When the rebase left the recorded commit and those before it unchanged, the record counts for the rewritten commit. When it changed any of them, even only the lines around a change, the record is out of date. Apply and archive keep the rule above, because both run before the PR stage.

Apply writes `review.md` when its review step ends, and `/jois-code:review slice <backlog>/<slice>` writes it too, so run that command to refresh an out-of-date review. It records the newest commit with 0 fix rounds and lists every open finding as not fixed. It writes nothing, and says why, when the static check did not run or a tracked file outside the data folder has an uncommitted edit.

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
