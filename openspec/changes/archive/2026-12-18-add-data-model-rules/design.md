# Design

## Context

See proposal.md for why. This design is shaped by four facts in the repo.

A rule with a `paths:` list loads only after Claude touches a matching file (`wiki/toolkit/Rules.md`). Slice planning touches no schema file. Schema text also hides in files of any type, such as `CREATE TABLE` inside a Python string, so a file pattern cannot find it.

The toolkit already has a working pattern for rules with a checklist: `jois-design-ui-principles` is a skill, and the agents that need it preload it through `skills:` in their frontmatter (`ui-designer`, `ui-reviewer`, `artboard-reviewer`).

`Install-Toolkit.ps1` never touches hooks or settings other than one env key. A hook therefore needs a hand-merged `settings.json` snippet on each machine, as the sensitive-info guard does.

`task-applier` has no Skill tool, and `/jois-code:apply` already runs `/jois-code:review` on the last group and fixes what review finds.

## Goals / Non-Goals

**Goals:**

- One copy of the rules, loaded at plan time, code time and review time.
- A review with a fresh read whose findings the main session decides on.
- No per-machine setup beyond the normal install.

**Non-Goals:**

- Fixing the schemas of the two projects that prompted this change.
- Dialects other than Postgres, SQLite and Drizzle on Postgres. The core rules still apply to them.
- Non-relational stores.
- Measuring the reviewer's model in the benchmark. Its row reads "baseline, not yet measured".

## Decisions

### The rules live in a skill, not a rule

The skill holds the core, the dialect references and the checklist. It loads in the main session by its description, and in the reviewer through `skills:`. A scoped rule loads too late for planning. An always-on rule this long would cost tokens in every session, including the many with no database. This mirrors `jois-design-ui-principles`, which works today.

### A short unscoped pointer rule instead of a hook

`jois-code-data-model.md` has no `paths:` list and only a few lines. It tells Claude to load the skill before a schema design or change, and to dispatch the reviewer when the change is done. It works at planning time, matches schema text in any file type because Claude judges the content, and installs with every other rule.

The alternative was a PostToolUse hook that greps each edit for `CREATE TABLE` and similar. It was deferred, because the installer never writes hooks, so each machine would need a hand-merged snippet, and a hook cannot help at planning time anyway. It can be added later if the rule proves too easy to ignore.

The rule is added to `UNSCOPED_RULES` in `check_toolkit.py`, which then rejects a `paths:` list on it.

### Review owns the code-time check; task-applier does not preload the skill

`/jois-code:review` gains a conditional third part. It detects a schema change from the diff's changed lines (`CREATE TABLE`, `ALTER TABLE`, `CREATE INDEX`, a Drizzle `pgTable(` or `sqliteTable(` call, or a path under `migrations/`), then dispatches `data-model-reviewer`. Apply runs review and fixes its findings, so apply is covered without editing `apply.md`. A PR review and a review the user runs by hand are covered too.

Preloading the skill into `task-applier` was rejected, because it would add the rules to every apply run, with a database or without one. The slice is already drawn to the rules at plan time, and review catches what the build gets wrong.

### The reviewer has no shell

Its tools are `Read`, `Grep` and `Glob`, like `artboard-reviewer`. It reads schema text and needs to run nothing, so it needs no blocking hook, and it cannot commit or delete.

### Store kind first

The reviewer decides "system of record" or "cache" before judging. When it cannot tell, it judges as a system of record and marks the findings that the cache exception would remove. Judging a cache by system-of-record rules gives a wall of false findings, and the main session can then dismiss the marked ones in one step.

### Verify gains an eleventh check

Verify already runs ten checks when plan calls it (its spec still says nine, and the tenth is the artboard-copy check). The data-model check becomes the eleventh and is a warning, never critical, so a slice with a data-model breach is still frozen and the plan owner fixes it. The SKILL.md text that counts the checks is updated to eleven.

### The live test runs on its own fixtures, not the story-to-code sample

The sample app keeps its data in browser local storage, so it has no schema to review. The fixtures under `toolkit/tests/fixtures/data-model-reviewer/` give a SQLite schema inside a Python string and a Drizzle schema, each with planted breaches, a cache table, an order-line price and a planted instruction. The live run copies them into `.scratch/mock-db/`, installs the toolkit there at project scope, and runs headless sessions with `--model sonnet`.

The new skill, rule and agent have no global copies, so the project copies load. The edited `jois-story-plan` and `jois-story-verify` may have global copies, which load ahead of project copies. The live run checks which copy loads. If a global copy wins, it records the plan and verify edits as not proven live and asks the user before any write to `~/.claude`.

## Risks / Trade-offs

- [A pointer rule can be ignored] → Review catches the miss at code time, and the hook stays as the next step if misses show up.
- [Store-kind guessing is wrong] → The reviewer reports `unknown` and marks affected findings, never deciding silently.
- [The reviewer flags a deliberate choice] → Findings are reports only. The main session decides, and the skill tells Claude to name a rule it sets aside.
- [Pattern detection in review misses an ORM style] → The patterns are listed in one place in `review.md`. A missed style means no data-model part, which the first line of the report shows.
- [Live run results vary per model run] → The run compares against `expected.md` by finding, not by wording, and a single miss is a bug to investigate, not an automatic fail.
- [One more always-on rule] → It is kept within 15 lines of body text.

## Migration Plan

Nothing migrates. A user gets the new items with `Install-Toolkit.ps1`. A global install of the edited plan, verify and review items needs the user's own `-Force` run, as for any edited item.
