# Findings: can the design agents read an artboard?

Checked on 2026-12-17 against a private mock canvas with two mock artboards.

## Result

The agents can reach the canvas, but the call their instructions describe does not exist in every session. Some sessions have the built-in `Artifact` tool. Others, like the one this check ran in, have no tool of that name and offer a set of `mcp__claude-artifacts__*` tools that replaces it. An agent whose `tools:` line lists `Artifact` is given the whole replacement set, already loaded.

So an agent that follows its file to the letter calls a tool that is not there, or reports that the session has no `Artifact` tool. That matches the user's report that a reviewer "doesn't have the artifact skill". The check did not see an agent give up: both agents found the replacement by themselves. Whether the other device failed this way is therefore likely but not proven.

The same gap is worse in the calling skills. `jois-design` and `jois-story-design` say to stop when `Artifact` cannot be called, so in such a session a design run refuses to start.

## Runs

All runs were subagents of one interactive session in a worktree. This client runs every subagent in the background, so there was no separate foreground run.

| Agent | `Artifact` | `ToolSearch` | `mcp__claude-artifacts__*` | Call that worked | Read |
| --- | --- | --- | --- | --- | --- |
| `artboard-reviewer` | absent | absent | callable, not deferred | `read_file` with the canvas link's id as `slug` and `path: project/<file>` | succeeded |
| `ui-designer` | absent | absent | callable, not deferred | the same | succeeded |
| `general-purpose` (control) | absent | callable | some deferred | `read_file` with the UUID, and with the full canvas link, as `slug` | succeeded |

Each agent quoted the marker text of the mock artboard as proof. `get_artifact` also takes the full canvas link, and returns the version without artboard content.

The `ui-designer` then edited, added and removed a mock artboard, with no error or prompt:

| Step | Call that worked |
| --- | --- |
| Version | `get_artifact`, `slug` = the canvas link; returns no artboard content |
| Read | `list_files`, then `read_file` with `path: project/<file>` |
| Edit in place | `edit_version` with `base_version`, `path` and `edits` |
| Add | files written under `.scratch/`, then `publish_files` in patch mode with `project/canvas.json` |
| Remove | `publish_files` with `remove` and `project/canvas.json` without the entry |

Each write returns a new version, which the next write passes as `base_version`. `read_file` with `paths` (several files) saves copies outside the project, so the agents read one `path` at a time.

## Verdict per candidate cause

| Candidate | Verdict |
| --- | --- |
| Wrong first call | Ruled in. The documented `Artifact` call does not exist in this kind of session. |
| Tool deferred, `ToolSearch` needed | Ruled out here. The tools are loaded for an agent that lists `Artifact`, so no agent needs `ToolSearch`. |
| Tool missing in a subagent | Ruled out here. |
| Invisible permission prompt | Not seen. No read stalled. |
| `out_dir` not writable | Does not apply. `read_file` has no `out_dir` and returns the text. |
| No artifact skill | Ruled out. No skill is needed to read. |
| Run from the main checkout, or on the other device | Not tested. |

## What follows

- Task 3.2 applies: document both calls. Tasks 3.1, 3.3 and 3.4 do not apply.
- The stop rule of the two design skills must accept the replacement tools.
