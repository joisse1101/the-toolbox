# Design

## Context

See proposal.md for the measurements. These facts shape the approach:

- A subagent cannot ask the user anything, so every question stays in the main session.
- `write-diagram.mjs` takes the whole slice as JSON on standard input, and `read-diagrams.mjs --slice` prints the whole slice. Both put the full text into the caller's context, even when an agent drafted it.
- `jois-story-plan/SKILL.md` is about 56 KB (roughly 16k tokens). A compaction loads it again in full, with every other skill used in the session.
- Agents get only the tools their file lists. The present agents list `Artifact`, but some desktop sessions offer only `mcp__claude-artifacts__*`.
- A story skill writes to the data folder only through a writer script (`toolkit-story-skills`).
- `slices/<slice>/decisions.md` already exists as the log of `/jois-code:run`, so the notes need another name.

## Goals / Non-Goals

**Goals:**
- The main session's context holds only the user's words, short agent reports and script results.
- Every stage can be resumed from files, after a compaction or in a new session.
- A slice has the same format and passes the same checks as today.

**Non-Goals:**
- Changing the design loop, the slice format, or any stage after plan.
- Lowering the start-up context (tools and connectors the user has turned on).
- Moving the context-map step to an agent. It is a conversation and reads little.

## Decisions

### Flow

```
 main session                          agents
 ------------                          ------
 check agents, scope, mode
 notes.md  ------------------------->  slice-reader
 outline + questions  <--------------    brief.md, .scratch/artifacts/
 ask user, save to notes.md
           ------------------------->  slice-drafter
 paths, summary, left out  <---------    UC-<slice>.md, tasks.md, slice.json
 user opens the files, says yes
 write-diagram --draft, compare
 save design copies
           ------------------------->  slice-verifier (fresh)
 findings  <-------------------------
 fix through the drafter, max 2 rounds
 freeze, commit, mark notes finished
```

### Working files live in `.scratch/plan/<backlog>/<scope>/`

`<scope>` is the slug of the Epic, Feature or story Title. The folder holds `notes.md` (written by the main session), `brief.md` (reader), and `UC-<slice>.md`, `tasks.md` and `slice.json` (drafter). `slice.json` holds the slice name, scope and stories.

- **Why not the data folder?** Files there need a writer script, a row in the file table and a `.gitignore` rule, and an older `.gitignore` block would not cover them. The skill already keeps its artboard files in `.scratch/`.
- **Cost:** `.scratch/` is local to one folder, so plan must run in the same folder as design. The handoff says so.
- The skill checks once with `git check-ignore` that the folder is ignored. When it is not, it says which line to add and goes on, because plan stages files only by explicit path.
- The folder is kept after a finished run, and `notes.md` is marked finished. The skills say that no cleanup removes the folder before plan has finished.

### Notes format

One list, oldest first, so an entry is added and never moved:

```
# Notes: data-portal, Feature "Sign in"
Status: open
- N1 [design] Search runs on Enter only. (user)
- N2 [plan] Session lifetime? 24 hours. (user, replaced by N3)
- N3 [plan] Session lifetime? 8 hours. (user)
- N4 [plan] Lockout after failed tries? Decide later. (deferred)
```

The source is `user`, `designer` (a rule the user accepted) or `deferred`. The slice's `## Design decisions` table stays the lasting record. The drafter maps each `N<n>` to its row, and the verifier checks that mapping.

### Three agents, not one

Each stage starts clean and ends in a file. One long-lived agent would carry the reader's sources into drafting and hit the same limit. The verifier is always a new agent, so it does not judge its own work. The drafter is resumed with `SendMessage` for the user's changes and the verifier's findings. When it cannot be resumed, a new drafter starts from the files.

All three run on Sonnet, as the user's subagent rule says, recorded as "baseline, not yet measured".

### The rules move out of `SKILL.md`

The reading rules go to `references/reading-sources.md` and the drafting rules to `references/drafting.md`, word for word where possible. The reader and the drafter read them, and the main session does not. `SKILL.md` keeps the conversation, the order of steps, the write, the freeze and the commit. This also shrinks what a compaction loads again.

*Alternative:* put the rules in the agent files. Rejected, because the rules cite the skill's conventions and scripts and should version with them.

### Script options

- `write-diagram.mjs <backlog> --draft <folder> [--check] [--repo]` builds the same input object from `slice.json` and the two files, then runs the present code. Standard input keeps working, because `jois-story-verify` uses it.
- `read-diagrams.mjs <backlog> --slice <slice> --compare <folder>` prints match or the file and section that differ, then the `canvases:`, `copies:` and `tasks:` parts. It ignores the generated story list and carried ticks, which the writer fills in itself.
- Both refuse a folder outside the current folder.

### Artboards

The reader's tool list names `Artifact` and the two `mcp__claude-artifacts__*` read tools, and it keeps what it read in `.scratch/artifacts/`. The design-copies step then bundles those files, so the slice is saved with the boards it was planned from. When neither tool reaches the agent, the main session downloads the files with `paths`, which prints no content, and resumes the reader. Task 2.1 finds out which case holds.

**Result of task 2.1 (2026-12-23).** In a desktop session that has only the `mcp__claude-artifacts__*` tools, the installed `slice-reader` read one board of a mock canvas. It loaded `list_files` and `read_file` through `ToolSearch`, saved the board, and the saved file equals the original. So the reader's tool list stays as it is, and the download by the main session is only the fallback. Listing `Artifact` also gave the agent the server's publishing tools, so its file forbids creating, changing or deleting an artifact.

### The review step

The user opens the draft files, as they chose. The reply holds the paths, a summary of a few lines per flow, the decisions, what the tasks leave out, and the freeze lists that exist today. A hand edit of the draft is welcome, so the main session runs `--check --draft` right before each yes/no.

## Risks / Trade-offs

- [The drafter misses something the user said in passing] → The notes are the only channel. The drafter accounts for every note, and the verifier compares the slice with the notes.
- [A Sonnet draft is weaker than today's] → Task 5.2 compares one Sonnet draft with the sample's recorded slice before the change is called done. The model is one line in the agent file.
- [Total token use may rise, because agents load rules again] → Accepted. The aim is a main session that does not compact.
- [The user approves without opening the file] → The summary lists decisions and omissions, and the question names the files.
- [A stale brief] → The brief records a hash of each story and the commit it read. Plan runs the reader again when either changed for a file the brief names.
- [An agent writes the slice or freezes by itself] → The guard in each agent file refuses those commands, and tests cover it.
- [An install has the skill and not the agents] → Plan stops at the start and names the install command.

## Live check (2026-12-23)

One headless Sonnet run planned the sample's Feature "Streaks" in the mock repo, with the answers in the prompt. It loaded only the mock repo's own skills and agents (`--setting-sources project`), so the skill was version 2.0.0 and no global copy was used.

**Result.** The slice was written, compared as a match, verified by three fresh verifiers with two correction rounds, and frozen. No critical finding was left, with 7 warnings and 3 suggestions. Every answer of the prompt is in the notes, and the notes are marked finished. The main session opened none of the files the spec lists. Nothing was committed, because the mock repo ignores its plan files. The run cost 2.91 USD, against 0.58 USD for the recorded plan stage of the older skill.

**Context of the main session**, in tokens per call:

| Moment | Tokens |
| --- | --- |
| First call | 64,923 |
| Outline and open decisions back from the reader | 74,004 |
| Last check before the write | 85,343 |
| End | 103,456 |

It grew by 38,533 tokens, under the target of 60,000.

**The draft against the recorded slice.**

| | Recorded | This run |
| --- | --- | --- |
| Criteria covered | 2 of 2 | 2 of 2 |
| Failure branches | habit not found (both streaks), cache not saved | the same, and check-off not saved |
| Decisions the prompt gave | 6 | the same 6, one deferred as `TBC`, 12 more |
| Tasks | 5 | 8 |

One difference is a choice this run made for the user: "habit not found" is raised with no message on the screen, where the recorded slice shows it.

**Stop and resume.** A second mock repo ran plan twice. The first session stopped after the checkpoint with every answer in the notes. The second session got only the plan command and none of the answers. It found the brief current, asked no settled question, had the slice drafted and ended with the review reply: paths, summary, decisions, open points, freeze lists and the yes/no. Its main session grew by 15,213 tokens. It also asked two new questions that came up while drafting.

**Changed because of these runs.**

- The first run printed the whole backlog file, which can be large, so the skill looks up rows with Grep.
- A first try of the resume ran the reader again only to get its outline, and that raised four new questions. The reader now saves its report in `brief.md`, and a resumed run reads it there.
- The `node -e` command for the story hashes failed when it ran from another folder. It is now `read-diagrams.mjs --hashes`, tested by script and not yet by a full run.

**Not tested.** The boards of the sample cannot be opened, so no design copy was bundled in a live run.

## Migration Plan

1. Merge. Nothing changes for the user until a reinstall.
2. The user reinstalls the two skills and the three agents (a write to `~/.claude`, so it needs their yes).
3. To roll back, reinstall the earlier version. Slices written by either version are the same format.
