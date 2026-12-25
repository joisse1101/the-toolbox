# Design

## Context

Issue #244 carries a draft skill and its tests in `handover-skill.zip`. The draft fits the toolkit's naming and version fields. `save_handover` sets hard limits: a bare file name `handover-*.md`, directly in the `memory` folder beside the session's transcript, UTF-8, at most 8,000 characters, and only for the caller's own running session. How the Ledger parses the file header is unknown, because its code is not in this repo.

## Goals / Non-Goals

**Goals:**

- A skill of plain instructions that stays inside the tool's limits.
- Proof from real runs, since the unit tests can only check text.

**Non-Goals:**

- A script in the skill.
- Making a worktree's handover appear in the main checkout's memory index.

## Decisions

**Instructions only, no script.** The session's own context is the input, and the remaining work is two small file edits and one tool call. A script would add a runtime dependency for little.

**Quote the `name` value.** The draft's `name: Handover: <title>` is not valid YAML because of the second colon. Use `name: "Handover: <title>"`, with no double quote or backslash in the title. The live runs showed that the Ledger takes the follow-up's title from the session, not from this line, so the quotes cannot show up there. A headless session has no title, and the Ledger then shows its session id. Leaving the line as it was would break any strict parser.

**Look for an unloaded tool first.** Claude Code can list MCP tools by name only and load them on demand. A session that checks only its loaded tools would wrongly say the tool is missing. The skill tells it to search its on-demand tools for `save_handover` first. A search by server name also reconnects a dropped server. During planning the Ledger's tools vanished on a refused connection and came back after such a search.

**Tell "not running" from "not connected".** A stopped server may show as missing tools instead of a failed call. When the session was told that the server failed to connect, the reply says to start the Ledger; when no such server is known, it says to connect one with `/mcp`.

**State the permission in the skill, not in the rule.** One sentence says that the user's command allows finding the memory folder and writing the two files. An exception in `jois-env-stay-in-repo` would load in every session for one skill.

**Keep the file beside the transcript in a worktree.** The tool accepts no other place. In a worktree this folder differs from the memory folder Claude loads, so later sessions do not see the index line there. The Ledger follow-up is the way back to the note. The Toolkit Guide says so.

**Test live against the real Ledger.** The user allowed it for this change. Successful saves use the real server from a mock repo under `.scratch/`, with made-up work. The three failures use no server, a closed port and a small stub server that returns an error, so the Ledger itself is never stopped. Runs are headless with Sonnet, without `--disable-slash-commands`, because the skill under test is a slash command.

## Risks / Trade-offs

- [Live runs add test follow-ups to the user's Ledger] → Make as few as possible, give them titles that start with `Test`, and list their numbers so the user can close them. No tool deletes one.
- [Live runs leave folders under `~/.claude/projects/`] → List them in the report and delete nothing there without asking.
- [A headless run may refuse to write in the memory folder] → Record the refusal as a finding. Pass only the permissions the run needs, never a bypass of all checks.
- [The Ledger may be stopped during the live test] → Try to reconnect once, then report the live task as blocked and leave it unticked.
- [The skill relies on Claude's transcript folder layout] → `save_handover` relies on the same layout, so both would change together.
