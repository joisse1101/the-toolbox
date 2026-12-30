# Design

## Context

Most facts of the report are already worked out somewhere:

- `readSliceQueue` in `toolkit/skills/jois-story-plan/read-slice-queue.mjs` answers the state, reason, needs and branch of every slice on the default branch, the run order, the build worktree and the slices that have not reached the default branch. It writes nothing and does not fetch. It is exported, and takes `listSessions` as an option for tests.
- `countTasks` in `diagrams/tasks.js` of the same skill counts ticked tasks. `lib/backlog/model.mjs` loads a backlog with `frozen` and `noDesign` per story, and `lib/design/design-index-csv.mjs` reads the story index of the designs.
- "Where each change stands" and "Depends on lines" in `toolkit/commands/jois-code/run.md` say how to read the state of an OpenSpec change. They are instructions for a session, not code.
- The mission file of `/jois-session-orchestrate` has the sections Goal, Now, Waiting, Next, Decided and Done.

`readSliceQueue` states are `merged`, `ready`, `being built`, `built elsewhere`, `blocked`, `waiting`, `needs the user` and `can start`.

## Goals / Non-Goals

**Goals:**

- The output of the script stays small, whatever the size of the project.
- One answer for the same state, because code decides the state and not a model.

**Non-Goals:**

- A copy of the slice rules. They stay in `jois-story-plan`.
- Progress inside a task, time estimates or costs.

## Decisions

**A script plus the main session, no agent.** An agent does not see the conversation, so the main session would have to brief it with most of the report, and its answer comes back into the same context. A fork sees the conversation but still returns the report as text. The script removes the part that would fill the context.

**Files.** `toolkit/skills/jois-session-status/` holds `SKILL.md`, `read-status.mjs` (reads git and files, prints) and `status-rows.mjs` (pure: takes facts, answers rows, order and counts). The pure part is tested without a repository.

**Call.** `node <skill folder>/read-status.mjs [<name> ...]`, run from the project folder. A name has a kind, so that a slice and a change with the same name are never mixed up: `slice:<backlog>/<slice>`, `backlog:<backlog>` (all its slices and Features), `feature:<backlog>/<Feature>` and `change:<name>`. No name means everything. The exit code is 0 when the report could be built, also with missing sources, and 2 on a wrong call.

**Output.** A first line `as of:` with the local time, because the session has no clock, then markdown, ready to copy: a heading and a table per part, then lines that start with `more:` (counts), `not found:` and `note:`. A cell holds one line of at most 160 characters, with `|` written as `/`. When the mission file exists, its Goal, Now, Waiting and Next sections are printed first, at most 40 lines, so that the session does not need to open it.

**Finding the plan skill.** The script looks for `read-slice-queue.mjs` in the folder `jois-story-plan` beside its own skill folder, then in the project's `.claude/skills/`, then in `.claude/skills/` of the home folder, and imports it dynamically. A failed import or a missing export becomes a `note:` line. A static import would stop the whole script when the skill is missing. Copying the code would make two versions of the rules.

**Slices.** Call `readSliceQueue` with no names, then filter, because it reads everything anyway and an unknown name would stop its order. The states map like this:

| Queue state | Row |
| --- | --- |
| `merged` | done, merged |
| `ready` | done, on `<branch>`, not merged |
| `being built` | running, with the tasks ticked in the build worktree |
| `built elsewhere` | in progress, with the tasks ticked in the worktree that holds its branch, else the queue's reason |
| `blocked`, `waiting` | the same word, with the first line of the reason |
| `needs the user` | needs you, with the reason |
| `can start` | can start |

Next is the first slice of `order` that can start, else the first waiting one. A slice of the working folder that the queue does not know is "not on `<default branch>` yet". Slices that only another branch holds are counted in a `note:`. When the queue reports an error that empties the order, no slice is next and the error is a `note:`.

**Planning.** For each backlog, load the stories and the design index from the working folder and group them by Epic and Feature in display order. Planned means frozen, because the plan skill freezes a story when its slice is written, and the change `story-status-column` uses the same meaning in the viewer. A story counts as designed when the index holds its ID or it is marked as needing no design. A backlog or an index that cannot be read becomes a `note:`.

**Changes.** The script reads the folders and git itself and does not call the `openspec` tool, which sees only the working folder and is slower to start. The rules follow "Where each change stands" of `run.md`, the first that holds:

1. Archived on the default branch: done, merged.
2. Archived on `feat/<name>` with no `wip` tip: done on that branch, not merged. With a `wip` tip: blocked.
3. `feat/<name>` holds the change folder: blocked with a `wip` tip, else in progress, with the tasks from the worktree that has the branch checked out, else from the branch.
4. Archived in the working folder: done, not merged.
5. The change folder is in the working folder: in progress when a task is ticked, else waiting for its open dependencies, else not started.

Next is the first change, by name order of the call and then alphabetically, that is not started, else the first waiting one. The five newest merged changes are listed and the older ones counted, with or without names. The archive date in the folder name orders the finished ones. For slices the order is the commit that added `ARCHIVED.md`, from one `git log` call.

The script says "in progress" and not "running" for a change, because files cannot show whether a session works on it. The skill tells the session to write running when this session, or a sub-session it knows of, is building it.

**No fetch.** `/jois-code:run-slices status` fetches first. Here a fetch would write to git's folder, and it fails or hangs without the network or a VPN. A `note:` says that merged work is known as of the last fetch. The user can fetch and ask again.

**Git calls.** Object reads are batched with `git cat-file --batch`, as the queue reader does, so the number of calls does not grow with the number of changes. Every call uses `--no-optional-locks`.

**The skill text** stays under about 70 lines, because it loads at each use. It holds the steps, the fixed form of the report, the two rules for a conflict and a missing source, and nothing about how states are worked out. Its `allowed-tools` holds only the script call.

**Name.** `jois-session-status` stands beside `jois-session-handover` and `jois-session-orchestrate`.

## Risks / Trade-offs

- [A typed command may wait while a long run such as `/jois-code:run changes` works in the same session. This is not checked] → The recipe says to run it in a second session of the same folder, which shows slices, plans and changes but not that conversation. The user tries it after installing.
- [After a compaction the session no longer knows which names are its own] → The mission file is printed when there is one, else the report covers the project and says so.
- [Stories that were planned on another branch show as not planned] → A `note:` counts slices that only other branches hold.
- [The queue's exported function changes] → The tests of this skill run it against the real `jois-story-plan` in the same repository, so a break fails there.
- [An installed `jois-story-plan` is older than this skill] → A missing export or a failed import is a `note:` that names `Install-Toolkit.ps1`.
