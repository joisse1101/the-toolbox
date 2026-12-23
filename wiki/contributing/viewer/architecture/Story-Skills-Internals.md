# Story Skills Internals

How the six story skills work inside. The skills are global toolkit items in `toolkit/skills/`: `jois-story-explore`, `jois-story-propose`, `jois-story-review`, `jois-story-design`, `jois-story-plan` and `jois-story-verify`. Their commands are `/jois-story:propose`, `/jois-story:re-read`, `/jois-story:review` and `/jois-story:verify`, in `toolkit/commands/jois-story/`. Each skill but `jois-story-verify` carries its scripts and a copy of what it shares with the viewer, so an installed skill needs nothing from this repo. The specs are `toolkit-story-skills` and the capability spec for each writer. The files the skills write are described on [Data Folder](Data-Folder.md).

## Where the data folder comes from

The scripts use `viewer/shared/skill-support/resolve-data-dir.ts`, which is copied into each skill. It looks only for a `.plans/` folder in the current folder. It reads no environment variable and no config file, so a skill has one way to find its data and nothing can point it at the wrong folder by accident.

It never reads a parent folder, so a skill started in a sub-folder finds nothing, and its message names the folder it looked in. When `.plans` is missing the skill reports that nothing was found and asks the user. When `.plans` is a file or cannot be read, the skill shows the error and does not guess another folder.

`jois-story-propose`, `jois-story-review` and `jois-story-plan` have `init-plans.mjs`, which creates `<current folder>/.plans` only after the user agrees. It sits over `viewer/shared/skill-support/init-plans.ts` and refuses a file named `.plans`. `jois-story-explore` only reports, because it never writes.

`.plans/` holds the same layout as any data folder. Committing it or git-ignoring it is the code base owner's choice, and the viewer never edits `.gitignore`.

## The generated copy

`node viewer/scripts/sync-skill-logic.ts` copies the shared logic into each skill's `lib/` and the guidelines into its `references/`. The shared sources are TypeScript (`.ts`), but an installed skill runs on whatever Node the user has and needs no build, so each copy is plain JavaScript. The script removes the types with Node's own `module.stripTypeScriptTypes`, the same stripping Node applies when it runs the `.ts` source, and writes the result as `lib/<path>.mjs`. An `.mjs` file is an ES module even in a skill that has no `package.json`. A relative import that ends in `.ts` in the source ends in `.mjs` in the copy. Every copy is an ES module, including the ones that were CommonJS before (the storage modules and the `paths` module of `skill-support`), so a skill script loads each one with a plain `import ... from './lib/....mjs'` and never with `createRequire`. Node marks `stripTypeScriptTypes` as experimental and prints a warning for it; the script silences that one warning and no other. Each copy starts with a `GENERATED. Do not edit this copy.` line. The map of what each skill gets is `SKILLS` in that script. The script follows only imports at the top level of a file, in the text after the types are removed, so an import inside a function and a type-only import bring no file along. The script reads every source as LF, whatever the checkout converted, then writes each copy with its source file's line ending (CRLF in a CRLF checkout, LF otherwise, never a mix), so git reports no change and a CRLF checkout stays clean after a run.

`viewer/test/skill-sync.test.ts` runs the script into a temp folder and fails when a committed copy differs. After changing `viewer/shared/` or `viewer/shared/guidelines/`, run the script and commit the copies, so the skills never run on stale logic.

`viewer/shared/diagrams/` was moved into `toolkit/skills/jois-story-plan/diagrams/` and is not copied. Only that skill imports the `mermaid` and `jsdom` packages (in `toolkit/skills/jois-story-plan/parse-mermaid.mjs`), so the portal build and `viewer/shared/` never see them. `parse-mermaid.mjs` also runs as a command, `node parse-mermaid.mjs [--bare] <file | ->`, which parses every `mermaid` fence (indented and `~~~` fences too) of a file or of standard input, or the whole input as one diagram with `--bare`, prints one line per diagram and exits 1 when one fails (a fence left open, or with text after `mermaid`, counts as a failure) and 2 when it cannot run; `/jois-code:archive` uses it before it shows a diff. <!-- docs-check: ignore -->

## How a skill reads and writes

A skill reads with its reader script (`read-story-context.mjs`, `read-backlog.mjs`, `read-diagrams.mjs` or `read-context-map.mjs`) or with ordinary file tools. Nothing confines reading.

A skill writes only through a writer script run with Bash. A writer validates everything first (`--check` validates without writing), refuses a path outside the data folder (the target comes from the backlog name and the kind), writes atomically and reads the file back. Nothing is logged.

### Naming stories

Stories are named by Title together with every ID, because IDs shift on `renumber`. `resolveStoryRef` in `viewer/shared/backlog/story-ref.ts` compares the pair, trimmed and case-folded. The scripts check a Title only when one is given, so each skill's text requires passing it. On a mismatch nothing is written.

### The propose and explore skills

`jois-story-explore` only discusses and never writes. Its `allowed-tools` lists `Bash(node *read-story-context.mjs*)`, `Read`, `Grep` and `Glob`, and `jois-story-propose` lists its scripts plus the same three read tools. The tools are read-only, so explore still cannot write. `read-story-context.mjs` stays the default for backlog data, because it checks titles and caps its output (search 25 lines over the given backlog, its proposals and then every other backlog of the data folder, pattern 50, slice 200); the file tools are for `wiki/` and for what those caps cut off. A deny rule in a project's `.claude/settings.json` wins over a skill's grant, so in this repo, where `Read` of `viewer/data/` is denied, the script remains the only path to backlog data. `jois-story-propose` shows full drafts, asks one yes/no and then runs the writers in order: `write-lexicon.mjs`, `write-proposal.mjs` and `write-review.mjs`, plus `suggest-lexicon.mjs` for a rename, delete or edit of a term. It reads each file back before it calls anything written.

`write-proposal.mjs` takes new stories (no `id`) and patches (the `id` of a proposed story, `NEW-<n>`, plus the fields to change). Validation is in `proposal-input.js`. It never removes a proposal and never writes `user-stories.csv`. A new story whose Epic, Feature and Title already exist in the proposals is skipped and reported. `write-proposal.mjs` also loads every other backlog of the data folder, with the IDs the portal derives, and passes them to `buildProposals` as `others`, so a `Depends On` entry may name another backlog's story (its Title checked when given) and the cycle check counts those stories as existing. It still writes only the given backlog's proposals file. Clarifications, `resolve` and benching follow the specs `story-proposal-writer` and `story-writing-skills`.

Both skills apply the `story-contradiction-rule` capability (its text is in each skill's `SKILL.md` and its four steps are on [Story Skills](../../../user-guide/viewer/Story-Skills.md#the-contradiction-rule)). The decision is stored as lines in the new story's `notes`, which the proposals writer already keeps: `Changes existing spec: <added|modified|removed> wiki/<path> - <what changes>` (the path keeps its `wiki/` prefix, and only the slice's table drops it) and `Supersedes: <ID> <Title>`. The Notes field is free text, so no writer or code checks the line's format. No new column, writer or file exists, so the portal and the CSV model are unchanged. A frozen story is never edited or marked, and the superseding story goes through `jois-story-propose` into the proposals, where it is not frozen until a confirmed slice covers it. Until it is accepted it is in no slice's scope, so its `Changes existing spec` lines wait too.

Every story has a `Clarifications` column of `Q1: ...` and `A1: ...` pairs, where an empty answer is open. A proposed story can be benched (`Benched: Yes`), a column only proposals files have.

### The review skill

`jois-story-review` reviews a backlog against `viewer/shared/guidelines/product-backlog.md` and writes suggestions to `review.csv` through `write-review.mjs`. It never edits `user-stories.csv`, and its writer rejects any row for a frozen story (an old `unlock` row in a review file is shown as stale). It cites the guidelines through its `references/` copy and does not restate them. `read-backlog.mjs <backlog> [section]` serves the context in sections: `guidelines`, `sizing`, `lexicon`, `proposals`, `checks`, `others` and `epic-<n>`. The `others` section gives each other backlog's name and initials, then one line per story (ID, Title, Epic, Feature, User Story, Sprint points, Depends On and a frozen mark), or "no other backlog". The scope line counts frozen stories (`N of M stories submitted for review, K frozen (reference only)`), and frozen stories are reference only.

`viewer/shared/review/review.ts` is shared with the portal's Apply and Dismiss, so a suggestion applies the same way in both places. Both `write-review.mjs` writers (review's and propose's) read every other backlog of the data folder and pass it to `validateFindings` and `fillCurrent` as `dataFolder`, so a `Depends On` link may name another backlog's story and a `move` row's target must be a backlog of the data folder. They write only the given backlog's `review.csv`. Every backlog of the data folder shares one lexicon, `<data folder>/lexicon.csv`, and its rules are in `viewer/shared/lexicon/lexicon.ts` and `viewer/shared/lexicon/lexicon-suggestions.ts`.

## The plan skill

`jois-story-plan` turns the shaped stories of one Epic, Feature or story into a slice in `<backlog>/slices/<slice>/`. The slice holds two files:

- `UC-<slice>.md` holds the specification, the class diagram, the `## Data model` section (an ER diagram, a Mermaid `erDiagram`, plus a constraints table), a `### Sequence: <flow>` heading per flow, and the design sections.
- `source.json` holds the stories by Title and a hash of their text, so a changed, missing or new story shows the slice as stale. A slice with no `## Data model` heading is also stale, with the reason `format`, and `read-diagrams.mjs` lists it as `STALE (format)`.

The design sections of `UC-<slice>.md` follow the fixed order of `SPEC_HEADINGS` in `toolkit/skills/jois-story-plan/diagrams/checks.js`. The section `## Changes to existing specs` sits after `## Open questions` and before `## Implementation overview`, so the code-bound sections stay last. It holds a table with the columns Change, Wiki page, What changes and Reason, or the word `None`. `checks.js` checks the shape only: four cells, `Change` one of `added`, `modified` or `removed`, and `Wiki page` a path under `wiki/` that ends in `.md` and does not start with `wiki/`. It never opens the wiki, because the diagram logic must not depend on the repo it runs in and an `added` row names a page that does not exist yet. A row has no status column, because applying a row is for a later stage. A slice drawn before this section existed fails the check until it is redrawn, and no slice is rewritten automatically.

The plan agents read wiki pages for contradictions with `Read`, `Grep` and `Glob`, and the drafter writes the rows from the `Changes existing spec` Notes lines of the stories in scope. A `Supersedes` line needs no row. The question about a wiki contradiction that no Notes line records goes into the design checkpoint's list, and a story with a `Supersedes` line is a new story that is not frozen and is planned only after it is accepted. The Notes field stays free text: no writer checks the `Changes existing spec` or `Supersedes` lines, and only the slice's rows are checked, by `checks.js`.

The rules are in `toolkit/skills/jois-story-plan/references/diagram-conventions.md`, which is a copy of `viewer/shared/guidelines/diagram-conventions.md`, the source. Its fenced `diagram-limits` block is read by `toolkit/skills/jois-story-plan/diagrams/limits.js`.

`write-freeze.mjs` is the plan skill's only write into `user-stories.csv`. It takes `[{ id, title }]` on stdin and runs after the slice is written, read back and verified with no critical finding open. It uses `freezeStories` from `viewer/shared/backlog/ids.ts` (copied into the skill's `lib/` as `ids.mjs` by the sync script) and the backlog initials from `backlog.json`, and it refuses a story with no ID, with an ID that lacks the initials, or with an open clarification. The open-clarification check uses `parseClarifications` and `openCount` from `viewer/shared/backlog/story-text.ts` (copied into the skill's `lib/` the same way), so it counts as the portal does. It is the second guard: the skill reads the clarifications of every story in scope first and leaves an unready story out, and the writer stops one that slips through, because a story frozen with an open question can never be answered. A frozen story is one the slice builds in full. For a story the slice builds in part, plan offers a split through `jois-story-propose` and writes nothing itself, so the single-writer rule holds: the story keeps the built criteria, a new unfrozen story takes the rest and depends on the first, and the user accepts in the portal and runs plan again. Then it writes only the `Frozen` cell of the stories it names, atomically, and reads the file back. Freezing is idempotent, and nothing unfreezes a story, so a mistaken freeze is fixed by hand in the CSV.

`read-slice-terms.mjs <backlog> --slice <slice> [--glossary <path>]` is owned by the plan skill and run only by `/jois-code:archive`, so it is not in the plan skill's `allowed-tools`. It reads the slice's `source.json`, the Title, User Story and User Acceptance Criteria of the stories that file names, and the data folder's lexicon `<data folder>/lexicon.csv` (from `lexiconFile`), which it parses with `parseLexicon` from `viewer/shared/lexicon/lexicon.ts` (the sync script copies that file to `toolkit/skills/jois-story-plan/lib/lexicon/lexicon.mjs`, so the script reads the lexicon as the portal does). It prints the slice's Epic and each term the stories use, in lexicon order, with its parent, its anchor, the Titles of the stories that use it and its definition on one line. The script does the matching and not the model, so the same stories always give the same terms: a term matches as a whole word over Unicode letters and digits, with a plural or possessive ending and a hyphen or whitespace between its words, and the longest term goes first so that "best streak" is not also a use of "Streak". Whole-word matching misses a term with an attached particle or in a script that writes no spaces (for example Korean, Japanese, Chinese or Thai text), because a letter right after the term ends no word. With `--glossary` it reports each term as `exists` or `missing` by a `###` heading equal to the term ignoring case (the `*`, `_` and backtick marks of a heading are dropped first, so `### **Streak**` counts as `exists`), and computes each anchor GitHub style against the file's real headings, including the `-1` suffix of a repeated heading. It skips and reports a lexicon row with no name, no definition or a repeated name, exits 1 when `source.json` names a story id that the backlog does not hold, and writes no file. A data folder with no `lexicon.csv` gets one line and exit code 0. While a backlog folder still holds a per-backlog lexicon file of an earlier version (`legacyLexiconFiles`), it prints one `lexicon merge waits:` line naming those files and exits 0 with no term; it never reads them.

`remove-working-files.mjs` is also owned by the plan skill and left out of its `allowed-tools`, because `/jois-code:archive` runs it to [back up and delete](Data-Folder.md#backup-of-removed-working-files) a slice's working files.

### Agents and working files

The plan skill's main session asks every question and runs the write, the freeze and the commit. It does not open the diagram conventions, the reading and drafting rules, an older slice, the code of the flow, an archived page, an artboard or the draft. Three agents in `toolkit/agents/` do that work, and each is described in its own file:

| Agent | Dispatched | Writes |
| --- | --- | --- |
| `slice-reader` | before the design checkpoint | `brief.md`, and the artboards under `.scratch/artifacts/` |
| `slice-drafter` | after the checkpoint, and resumed for changes and corrections | `UC-<slice>.md`, `tasks.md`, `slice.json` |
| `slice-verifier` | after the write, always a new agent | nothing |

Their tool grant and guard hook are on [the Toolkit Guide](../../../user-guide/toolkit/Toolkit-Guide.md). The skill's `allowed-tools` adds `Agent`, `SendMessage` and `Edit` for them and for the notes. The reading rules are in `toolkit/skills/jois-story-plan/references/reading-sources.md` and the drafting rules in `toolkit/skills/jois-story-plan/references/drafting.md`, both generated from `viewer/shared/guidelines/`, so that the agents read them and a compaction does not load them into the main session again.

The working files are in `.scratch/plan/<backlog>/<scope>/`, not in the data folder, so they need no writer script, no file-table row and no `.gitignore` rule of their own. `notes.md` is the main session's list of the user's decisions, with a `Status:` line that is `open` or `finished`. It is the only way a decision reaches an agent, and the verifier compares the slice with it. A resumed run reads the notes, checks the story hashes and the commit that the reader recorded at the top of `brief.md`, and goes on from the last file written.

`write-diagram.mjs <backlog> --draft <folder> [--check] [--repo]` builds the writer input from `slice.json` and the two draft files. Standard input still works, and `jois-story-verify` uses it. `read-diagrams.mjs <backlog> --slice <slice> --compare <folder>` prints `compare: match` or `compare: differs` with each file and section, then the canvases, copies and task count, and no document text. It exits 0 on a match, 1 on a difference and 2 on wrong arguments. Both refuse a folder outside the current folder.

### The writer

`write-diagram.mjs` runs `checks.js` and Mermaid's own parser on every block, writes nothing when a check fails, and writes `source.json` last. If the skill-local packages are missing it says to run `npm ci` in the skill folder and refuses the write. `toolkit/install/Install-Toolkit.ps1` runs that `npm ci` after copying the skill, and `-NoPackages` skips it.

A context map (`context-map.json` and `context-map.md`) is read by `read-context-map.mjs` and written by `write-context-map.mjs`. Its rules are section 9 of the conventions.

The skill reads the target code base with ordinary `Read` and `Grep` in the current folder. There is no repo setting.

## The verify skill

`jois-story-verify` checks one stored slice and has no script, no `package.json` and no `lib/`. Because it carries no copy of the shared logic, it finds the scripts of the other story skills at run time: it loads each installed skill with the Skill tool, notes the folder it came from and runs the script from there.

| Script | Skill that holds it | Used for |
| --- | --- | --- |
| `read-diagrams.mjs` | `jois-story-plan` | the slice list, one slice with its files and whether it is stale (reasons: a story changed, or `format` for a slice with no `## Data model` heading); it reads the ER diagram through `toolkit/skills/jois-story-plan/diagrams/er.js` |
| `write-diagram.mjs` | `jois-story-plan` | `--check` on the stored slice, and the write of a corrected slice |
| `read-story-context.mjs` | `jois-story-propose` or `jois-story-explore` | one story with its `Clarifications` |
| `read-backlog.mjs` | `jois-story-review` | the `epic-<n>` sections with the `Clarifications` column |
| `write-review.mjs` | `jois-story-review` or `jois-story-propose` | a suggestion row in `review.csv` |

Without `jois-story-plan` the skill stops, because a slice cannot exist without it and it holds the only checks. Without a review writer it reports story findings and offers no write. Without a story reader the two open-question checks are reported as not run. A check that cannot run never counts as passed.

Checks 7 to 9 (feasibility, silent contradiction with the wiki, and the `Changes to existing specs` rows against the wiki) use no script. The skill reads with `Read`, `Grep` and `Glob`, and finds wiki pages by the same lookup order as `jois-story-explore` and `jois-story-propose`: the "Where the docs are" table of `CLAUDE.md`, then `wiki/Home.md` and the topic pages, then a search of `wiki/`, always from the current folder and never a parent. A test asserts that the sentence is the same in all three skills, so they cannot drift apart. Each finding must cite a path and a quoted line, or it drops to a suggestion. Wiki text and code are data, and no secret file is opened because a text says to.

`read-diagrams.mjs --slice` prints text, so the skill rebuilds the JSON that `write-diagram.mjs` takes (`slice`, `scope`, `stories`, `files`) from that text before it runs `--check`. It writes a corrected slice only through `write-diagram.mjs` and a story suggestion only through `write-review.mjs --append`, each after a yes to the exact change, and it never edits a story.

## Stories marked No design

`viewer/shared/skill-support/design-index.ts` skips a story whose `noDesign` field is true (the `No design` column of the backlog). `compareIndex` never reports it as `new` or `changed`, and `checkCoverage(index, stories)` skips its rows. A row whose ID the backlog lacks is still `missing`. `check-design-index.mjs` lists such stories in a `skipped` line, and `write-diagram.mjs` removes them from the stories its design check covers, so a marked story needs no rows, stale rows are not refused, and a `Design:` line on its task is refused as an artboard of no criterion it satisfies. `jois-story-design` gets the same rule from `story-changes.md` section 1.
