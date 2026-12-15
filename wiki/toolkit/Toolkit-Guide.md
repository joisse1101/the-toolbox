# Toolkit Guide

This page lists every item in the toolkit, says what each one does and says when to use it. The toolkit is the folder `toolkit/`: reusable files for Claude Code that you copy onto a machine or into a project. To put them there, see [Install](Install.md). To see which items to run for a job, see [Task Recipes](Task-Recipes.md). The rules, which load without being called, have their own page: [Rules](Rules.md). A script, `toolkit/benchmark/run-benchmark.mjs`, measures which model each stage needs, and the record of its results is `toolkit/benchmark/model-choices.md`: see [Benchmark](Benchmark.md).

## Four kinds of item

A **skill** is a folder with a `SKILL.md` file. Claude Code loads it when its description matches the request, or when you name it. A skill may carry scripts and reference files.

A **command** is a markdown file you start by typing a slash, such as `/jois-git:stage`. A folder under `toolkit/commands/` is a namespace, so `toolkit/commands/jois-git/stage.md` is `/jois-git:stage`. Every command is manual only: it declares `disable-model-invocation: true`, so Claude never starts one on its own and its description does not fill each session's skill list. The exceptions are the commands another command starts through the Skill tool: `/jois-code:validate` and `/jois-code:review`, and the stages `/jois-code:run` starts (`/jois-code:apply`, `/jois-code:archive`, `/jois-git:write-pr` and `/jois-git:update-pr`); `/jois-code:run` and `/jois-code:triage` stay manual only; see [Command Details](Command-Details.md).

A **rule** is a short instruction file that Claude Code loads by itself. Some load at session start and some only when a matching file is touched.

An **agent** is a helper with its own context and its own tool list. A command dispatches it, and you do not start one by hand.

Every item is named `jois-<domain>-<thing>`. `jois` is the owner, so a name never collides with a built-in or third-party item. The domain says what the item is for:

| Domain | Meaning |
| --- | --- |
| `code` | writing source code |
| `git` | commits and pull requests |
| `docs` | documents written from notes |
| `design` | how a user interface looks and how its frontend code is structured |
| `story` | user-story backlogs: exploring, proposing, reviewing, planning and verifying stories |
| `comms` | how Claude writes replies and documents |
| `env` | where Claude may install and write |
| `test` | how Claude verifies a change |
| `init` | setting a project up |

Skills and rules are named `jois-<domain>-<thing>`, and a command namespace folder is `jois-<domain>`, so `toolkit/commands/jois-git/stage.md` is `/jois-git:stage`. A new domain picks its own word. The `/opsx:*` commands are the one exception. The `openspec` command-line tool generates them and overwrites them on every `init` and `update`, so the toolkit keeps no copy. Use `/jois-init:opsx` to set a project up for them.

## Skills

The toolkit holds seven skills, in `toolkit/skills/`.

| Skill | What it does | Use it when |
| --- | --- | --- |
| `jois-design-ui-principles` | Gives visual-design rules and frontend structure rules, with a checklist and reference files read on demand. It uses the project's design tokens first and fills gaps from starter values. | You design, build, style or review a page, component, form or layout, or ask to "make it look better". Not for behaviour-only changes, command-line tools or backend code. |
| `jois-init-docs-templates` | Holds the files that `/jois-init:docs` copies into a project, the two commit-guidance blocks that `/jois-init:opsx` writes (in `opsx/`), and `check/check_init.py`, a read-only script that reports whether a project's blocks still match them (never copied into a project): the checker, the builder and their tests, the starter `wiki/` pages and the docs standard page, the four OpenSpec templates (proposal rules, tasks rules, apply guidance and archive check), then for GitHub the workflows, and for GitLab the publish script, its test and the `pre-push` hook. It also holds three skeletons for the contributor pages (setup, testing and repository layout), which `/jois-init:contributing` fills in. | Never directly. It is not a skill to invoke, and `/jois-init:docs` and `/jois-init:contributing` read it. <!-- docs-check: ignore --> |
| `jois-story-explore` | Talks new stories through with you against the backlog guidelines and the existing stories. It never writes a file. | You want to explore, shape or brainstorm stories before saving them. |
| `jois-story-propose` | Shows full drafts, asks one yes or no, then writes proposed stories, edits to backlog stories, new lexicon terms and term changes through its writer scripts. It never edits the backlog file. | The stories are agreed and you want them saved for the viewer to show. |
| `jois-story-design` | Draws the accepted stories of one Epic, Feature or story from the user's Design System artifact (then repo tokens, then defaults) onto the backlog's shared pages canvas on claude.ai, one canvas page per flow, with an interaction artboard (`<flow>-<interaction>-interaction`) for a criterion that spans more than one screen state. It writes the story index of each acceptance criterion and its artboards to `<backlog>/design-index.csv`, and records the canvas name and link in `<backlog>/designs.json`, a local git-ignored file. It writes only after you confirm, never changes a story or the repo, and runs only in an interactive session, because a headless `claude -p` session has no Artifact tool. | The stories have screens and you want them designed or a stale design redrawn. A backend-only scope needs none. |
| `jois-story-review` | Reviews a whole backlog against the backlog guidelines, reports findings with fixes and writes them as suggestions the viewer can apply. It never edits the backlog file. | You want a backlog audited, sanity-checked or INVEST-checked. |
| `jois-story-plan` | Draws the context map of a backlog and turns the stories of one Epic, Feature or story into a slice: a use-case specification with class and sequence diagrams. When a design exists for the backlog, it writes a `Design:` line (`<canvas>#artboard-<stem>`, with a short canvas name that `designs.json` resolves) under each task that builds a screen, so the apply and validate stages can open the artboard. It writes only after you confirm, and the same yes also covers a check of the written slice with `jois-story-verify` and, when that finds nothing critical, the freeze of the stories the slice covers (the `Frozen` column is its one write into the backlog). | You want stories planned, drawn or specified, or a stale slice redrawn. |
| `jois-story-verify` | Checks one stored slice before it is built: stale, document and diagram checks, a criterion with no task, a `TBC` decision, an open clarification question and a task that waits on an open item. It ranks each finding critical, warning or suggestion with a fix. It writes only after you approve: slice fixes through the plan skill's writer, story problems only as suggestions. It has no scripts of its own and needs `jois-story-plan` installed. | You want a slice verified or sanity-checked before you build from it. |

The six story skills are explained for their users in [Story Skills](../viewer/Story-Skills.md), and their internals in [Story Skills Internals](../viewer/architecture/Story-Skills-Internals.md).

## Commands

The toolkit holds twenty commands, in `toolkit/commands/`, in five namespaces.

| Command | What it does | Use it when |
| --- | --- | --- |
| `/jois-code:apply slice <backlog>/<slice>` | Builds a slice written by `jois-story-plan` one group of tasks at a time. It also takes `<backlog>/<slice>`, `<backlog> <slice>`, a slice name or a backlog name alone, or nothing, and asks which slice when the argument is not exactly one. It first checks that the slice is current with the plan skill's `read-diagrams.mjs` and stops on a stale slice. It hands each group to the `task-applier` agent, ticks each task in the slice's `tasks.md` and commits the finished group by itself on a branch other than `main` or `master`. Before the tests it reviews the code with `/jois-code:review` and fixes what the review finds. It then runs the tests once, as the last group's task, with `test-runner`. Otherwise it commits nothing, says which condition failed and stops. It stages `tasks.md` only when git tracks it, never stages `review.md` and never pushes. | You have a slice whose build tasks are written. |
| `/jois-code:validate slice <backlog>/<slice>` | Tests whether the code does what a slice says. It turns the slice's `Satisfies:` rows and its stories' acceptance criteria into claims, tests each in a throwaway checkout under `.scratch/` with the `code-validator` agent, and reports each as `met`, `not met` or `could not test`, with evidence. It writes `validation.md` into the slice folder after a full run and `validation.partial.md` after a run for one story. It never edits the code, commits or pushes. | A slice is built and you want to know whether its requirements are met. |
| `/jois-code:validate <PR number>` | The PR form of the same command. It builds the claims from the PR description and the issue it links, so it works for someone else's PR with no slice. It asks for your yes before it runs a PR whose author is not you, and it only prints its report. | You review a PR and want its claims tested. |
| `/jois-code:review [<PR number>] [slice <backlog>/<slice>] [low\|medium\|high\|xhigh] [--comment]` | Reviews a PR, or the current branch against `main` when you give no number, in one step. It runs the built-in `code-review` skill (the static check against `CLAUDE.md`, the rules and the wiki), then `/jois-code:validate` (the behavioural check), and prints one report with the two parts apart. A branch with no `slice` makes it ask for a slice or a PR number. With `--comment` it asks one yes/no question before the static check, because the skill posts while it runs. It refuses `--fix` and never edits, commits or pushes. | You want a PR or branch checked against the rules and against its claims. |
| `/jois-code:run slice <backlog>/<slice>` | Takes one planned slice through apply, validate, archive and the PR stage (write-pr, or update-pr when `review-comments.md` exists) from one command. It rereads the slice folder before each stage, starts each in your session (apply and archive in `run` mode, which logs each skipped question in `decisions.md`), fixes `not met` claims and open review entries for at most two rounds together, and stops on a stale slice, a `could not test` claim, a pending story change, a `blocked:` or failure, a question with no default, and at the confirmation word of write-pr or update-pr. It never pushes, opens a PR or merges, and only you start it. | A planned slice should reach an open-ready PR without you typing each stage. |
| `/jois-code:archive [slice] [<backlog>[/<slice>]]` | Folds a built and validated slice into the existing topic pages of the project's `wiki/`. It takes `slice <backlog>/<slice>`, `<backlog>/<slice>`, `<backlog> <slice>`, a slice name, a backlog name or nothing, and asks which slice when the argument is not exactly one. It refuses a stale or unfinished slice, or one whose `validation.md` is not `Validated: yes` at the current commit. It maps each part of the slice to a page and waits for your approval, applies the slice's `Changes to existing specs` rows as diffs you approve, adds the lexicon terms that the slice's stories use to the wiki's `Glossary.md` page as new entries it never rewrites, links their first use in the text it drafts, and writes `ARCHIVED.md` into the slice folder with a validation and review summary. It commits the wiki pages, `ARCHIVED.md` and `source.json` by themselves on a branch other than `main` or `master`, deletes nothing and never pushes. The working files are removed later by `/jois-code:archive cleanup`, once the PR has merged. A reduced slice is not archived again. | A slice is built and validated and its wiki pages must now describe it. |
| `/jois-code:triage [<PR number>]` | Measures the review comments on a slice's PR against its frozen stories and the project's rules, and sorts each as a bug, a quality issue, a story change or new scope, with evidence. It records them in `review-comments.md`, drafts stories for a story change or new scope through `jois-story-propose`, and drafts one reply per comment that it posts only after you type a confirmation word. It never merges, pushes, commits, edits code or resolves a thread, and only you start it. | A reviewer commented on the PR of a slice. |
| `/jois-docs:meeting-minutes` | Turns pasted notes, or a notes file, into minutes in a fixed template. It asks for every gap, shows the minutes and saves only after you confirm. | You have meeting notes to turn into minutes. |
| `/jois-git:stage` | Clears a messy working tree one concern at a time. It stages, proposes a message, waits for a confirmation word, commits and repeats until the tree is clean. It needs no OpenSpec change. | You have many uncommitted changes to split into clean commits. |
| `/jois-git:write-pr` | Opens GitHub pull requests, or GitLab merge requests, for the commits on the current branch, grouped by concern, from the team template. It never merges and lists the merge commands for you to run. | Your commits are ready for review. |
| `/jois-git:update-pr` | Brings the open pull request of the current branch up to date: restacks after its base PR merged, pushes new commits and refreshes the body. It never merges, and Claude may start it only when you ask or from `/jois-code:run`. | A PR already exists and the branch changed or its base merged. |
| `/jois-git:land` | Brings a stack of squash-merged PRs up to date after a merge: restacks every PR above the merged one, checks each restack with `git range-diff`, then tidies local branches and merged slices. It pushes without a word only when nothing changed, and it never merges. | You merged a PR that others are stacked on, or you want a `/loop` to watch for it. |
| `/jois-git:write-issue` | Drafts a bug, feature or task issue from the team templates and creates it on GitHub (`gh`) or GitLab (`glab`). For a feature or task designed on a canvas it saves the named artboards as files that open in a browser, zips them in `.scratch/` for you to attach to the issue, and writes a design block that names the zip and its files (never a link) and ends with a line to run the `ui-reviewer` agent. It creates issues and nothing else. | You want to file an issue. |
| `/jois-git:write-release` | Drafts release notes from the PRs merged since the last `v<number>` tag, in one fixed layout, marks every guess as unchecked and blocks the confirmation word while Breaking changes or Migration steps rest on one. After the word it creates the tag and the release with `gh` or `glab`. It never deletes or edits a release, never deletes a tag and never pushes, and only you start it. | You want to publish a release. |
| `/jois-init:opsx` | Sets OpenSpec up in a project: runs `openspec init` when `openspec/` is missing, checks the global workflows and adds the commit guidance to `openspec/config.yaml`. | A project starts using OpenSpec. |
| `/jois-init:docs` | Sets the docs process up in a project: nested pages in `wiki/`, a checker, a builder, a docs standard page (`wiki/Writing-The-Docs.md`) and a one-way wiki publish, on GitHub (workflows) or on GitLab (a publish script and a `pre-push` hook), read from the `origin` remote. In an OpenSpec project it also writes the planning rules: the proposal's Wiki pages list and the docs tasks, which archive then checks. | A project needs a docs wiki that is checked for drift. |
| `/jois-init:contributing` | Drafts the contributor pages of a project once, from what its files show: a setup page, a testing page and a repository-layout page in a `contributing` folder under `wiki/`. Each page is shown with its Home and sidebar links and written only after your yes, and the command then offers one routing row for the root `CLAUDE.md`. It runs nothing from the project, never reads secrets and never changes a page that exists. | `/jois-init:docs` has run and the project has no contributor pages yet. |
| `/jois-story:propose` | Writes the stories, backlog edits and lexicon terms agreed in this session straight to the viewer's files, without the yes or no step of the skill. The command is your go-ahead. | You finished exploring with `jois-story-explore` and want it saved now. |
| `/jois-story:re-read` | Re-reads the backlog, proposals, lexicon and the stories under discussion after you changed them outside the session, says what changed and carries on. It writes nothing. | You edited the files in the portal or a spreadsheet during a session. |
| `/jois-story:review` | Audits what this session shaped and wrote, for sync, and lists what is left to do. It writes nothing. | You want to check the session's work before you stop. |
| `/jois-story:verify` | Runs `jois-story-verify` on the slice you name, checks it against the slice's own rules and against the wiki and code of the current folder, and ends with the ranked report. It never edits the wiki or the code. It writes a correction or a suggestion only after you answer yes to the exact change. | You want a written slice checked before you build from it. |

## Rules

The toolkit holds sixteen rules, in `toolkit/rules/`. The [Rules](Rules.md) page says when each one loads and why. Nine are scoped to file types and seven are not.

| Rule | What it asks | Loads |
| --- | --- | --- |
| `jois-code-architecture-boundaries` | Keeps frontend, backend and shared code apart: no import across the boundary, one shared contract definition, authorization on the server. | When source code is touched |
| `jois-code-config-files` | Mechanics for configuration files. | When a YAML, JSON or TOML file is touched |
| `jois-code-core-principles` | Language-agnostic principles: simplicity, one job per unit, fail fast, no real user state in tests. | When source code is touched |
| `jois-code-java` | Java mechanics. | When a Java file is touched |
| `jois-code-python` | Python mechanics. | When a Python file is touched |
| `jois-code-quality` | Concrete code smells to avoid and a testing structure to follow. | When source code is touched |
| `jois-code-scripts` | Mechanics for PowerShell, Bash and batch scripts. | When a script is touched |
| `jois-code-typescript-react` | TypeScript and React mechanics. | When a TypeScript, JavaScript, CSS or HTML file is touched |
| `jois-comms-documents` | How to write markdown: purpose first, a header per topic, bullets only for parallel items. | When a markdown file is touched |
| `jois-comms-replies` | How to write replies: plain words, the answer first, when to decide and when to ask. | Every session |
| `jois-env-local-installs` | Installs only inside the project folder. | Every session |
| `jois-env-protect-sensitive` | Nothing sensitive goes into a file git tracks: no work links, real names, brand names, home paths or credentials. Claude writes `mock` ids, `example.com`, `C:\Users\<you>\` or a fake name instead. A hook and the `jois-protect` command back it up (see [Install](Install.md#the-sensitive-info-guard)). | Every session |
| `jois-env-stay-in-repo` | Every file Claude creates for its own work goes under `.scratch/` in the project, and nothing is read or written outside it. | Every session |
| `jois-env-subagents` | Subagents and headless sessions run on Sonnet, or Haiku for pure search, and ordinary delegated work goes to `jois-worker`. | Every session |
| `jois-git-commit-hygiene` | One concern per commit. A commit needs the user's confirmation word, except in an apply flow, which commits a checked concern by itself on a branch other than `main` or `master`. A push always needs the word. | Every session |
| `jois-test-mock-data` | Test and verify with mock data and mock systems by default. | Every session |

## Agents

The toolkit holds seven agents, in `toolkit/agents/`. A command or the main session dispatches them, so you do not run them yourself.

| Agent | What it does | Dispatched by |
| --- | --- | --- |
| `task-applier` | Applies one group of tasks of a slice or a change in order, stops at the first blocked or failed task and reports per task what it changed and what it saw. It has a 50-turn limit. Hooks block `git commit`, `git push`, `gh`, a recursive and forced `rm`, and an edit of a change's or a slice's `tasks.md`. It also has the `Artifact` tool, to open the `Design` links of its tasks (see [Task Agent](Task-Agent.md)). | `/jois-code:apply`, or a session following the apply guidance of `/opsx:apply` |
| `test-runner` | Runs only the test commands the project's own instructions name, for the files a change touched, and reports each command with its exit code and counts. It uses the Haiku model, has no edit tools and installs nothing. | `/jois-code:apply` or the apply guidance of `/opsx:apply`, for the last group's test task |
| `jois-worker` | Does one ordinary delegated task that needs no skill and reports back. It uses the Sonnet model, has no `Skill` tool so its context carries no skills list, and has a 40-turn limit. A hook blocks `git commit`, `git push` and `gh`. | Claude, following the `jois-env-subagents` rule |
| `code-validator` | Tests one group of claims in a throwaway checkout and reports one verdict per claim with its evidence. It has a 40-turn limit and no edit tools, but it has the `Artifact` tool to open the artboards linked to claims. Hooks block `git commit`, `git push`, `gh` and a recursive and forced `rm`. | `/jois-code:validate` |
| `ui-reviewer` | Checks a finished, running user interface against the artboards it was designed on, and reports one verdict per artboard and state with its evidence. It drives the page at each artboard's width, tests the interactions the artboards show, and applies the checklist of the `jois-design-ui-principles` skill, so that skill must be installed (without it the principles check reports `could not check`). It uses the Sonnet model and has a 50-turn limit. It has no edit tools, but it has the `Artifact` tool to open linked artboards, and it can read a saved copy under `.scratch/artifacts/` without it. Hooks block `git commit`, `git push`, `gh` and a recursive and forced `rm`. | The main session once a UI change is built, or the how-to-check line of an issue |
| `ui-designer` | Draws and changes artboards on a pages canvas from the brief of the shared design loop, and returns a summary with the canvas version before its first publish and no artboard markup. It reads the design system and the canvas once, draws from the design system, then the repo's tokens, then defaults, edits an artboard in place under its file name, and holds every deletion as pending until the brief says the user said yes. It writes no file of the project. It uses the Sonnet model, has an 80-turn limit and needs the `jois-design-ui-principles` skill. It has the `Artifact` tool. Hooks block `git commit`, `git push`, `gh` and a recursive and forced `rm`. | The design loop, resumed for each review round and for the deletions |
| `artboard-reviewer` | Reads the markup of the artboards on a pages canvas through one lens, `visual` (the checklist of `jois-design-ui-principles` and the design system's tokens) or `ux` (flows, states, error messages and copy). It reports findings that each name an artboard and a fix, skips artboards pending deletion, and lists what a rendered image would have been needed for. It uses the Sonnet model and has a 40-turn limit. It has no shell and no edit tools, and it never publishes, but it has the `Artifact` tool to read the artboards. | The design loop, two at a time (one per lens) in each review round |

Each agent's model follows the model-choice record, `toolkit/benchmark/model-choices.md`, and `python toolkit/check_toolkit.py` fails when an agent file names another model than its row. The record starts as the baseline in the table above and changes only by the rule on the [Benchmark](Benchmark.md) page. A changed agent file reaches `~/.claude` only after a reinstall that you approve.

A hook is a check that runs before a tool call and can refuse it. The task agent, the worker, the validator, the UI reviewer, the UI designer and the test runner each carry one, so they cannot commit, push or call GitHub.

`/jois-code:apply` needs `task-applier` installed and stops without it. It also looks for `test-runner`, and when that is missing it names the missing agent and stops before the last group, which holds the test task. The slice form `/jois-code:apply slice <backlog>/<slice>` also needs the `jois-story-plan` skill installed, and stops with a note naming `Install-Toolkit.ps1` without it.

## Benchmark

| Item | What it does | Use it when |
| --- | --- | --- |
| `toolkit/benchmark/run-benchmark.mjs` | Runs the `apply` or `validate` stage live in the sample mock repo on the models you name, checks that the run used them, scores it and appends a row to the results table. It starts only with `--yes`, and it is never run by a test, CI or a command. | You want to know whether a cheaper model can do a stage. Each run costs real tokens. |
| `toolkit/benchmark/model-choices.md` | The record of the model chosen for each agent and orchestrator step, with the results behind it. | You change an agent's model, or want to know why it has the one it has. |

The [Benchmark](Benchmark.md) page explains cases, arms, the cost guard and the decision rule.

## Where the numbers come from

The counts on this page were read from a listing of each folder, not from the READMEs. The seven skills, twenty commands, sixteen rules and five agents are every entry in `toolkit/skills/`, `toolkit/commands/`, `toolkit/rules/` and `toolkit/agents/`.

## The protect scripts and the launcher

Two folders sit beside the four kinds of item. `toolkit/protect/` holds the PowerShell scripts of the sensitive-info guard: the shared matching function, the `jois-protect` command, the Claude write hook and the two git hooks. `bin/` at the repo root holds only `jois-protect.cmd`, a small launcher that runs the script, so that you can type `jois-protect` from any folder once `bin/` is on PATH. The installer does not copy either folder. [Install](Install.md#the-sensitive-info-guard) says how to wire them up.
