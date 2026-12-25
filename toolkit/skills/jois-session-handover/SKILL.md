---
name: jois-session-handover
description: Write this session's handover note and save it to the Ledger as a follow-up. Runs only when the user types /jois-session-handover.
argument-hint: "[note]"
disable-model-invocation: true
metadata:
  version: "1.0.0"
  last_updated: "2026-12-25"
---

# /jois-session-handover

Write a handover of the work in this session, then save it to the Ledger. Do it yourself, in this session.

- Session id: `${CLAUDE_SESSION_ID}`
- The user's note, empty when none was given: <user-note>$ARGUMENTS</user-note>

Never start another Claude run, edit no file but the two named below, and commit nothing.

The user's command allows finding the memory folder and writing these two files, and nothing else outside the project.

## 1. Find the memory folder

Claude's folder is the one in the CLAUDE_CONFIG_DIR environment variable when it is set, else `.claude` in the user's home folder. In its `projects` folder, find the folder that holds `${CLAUDE_SESSION_ID}.jsonl`. The memory folder is `memory` inside that folder. Create it if it is missing.

## 2. Find or write the handover file

Your file in the memory folder is named `handover-*-<first 8 characters of the session id>.md`.

- **There is one and nothing was done since it was written:** keep it as it is. If the user gave a new note, change only its note line.
- **There is one and the work moved on:** update that file. Never write a second one.
- **There is none:** write `handover-<slug>-<first 8 characters of the session id>.md`. The slug is a short title of the work in lowercase, with a dash for each run of other characters than `a-z` and `0-9`, at most 40 characters.

The file has this form. Keep the five headings, in this order, and add no other heading.

```markdown
---
name: "Handover: <title>"
description: Handover written with /jois-session-handover on <YYYY-MM-DD HH:MM> UTC for session <session id>; read it to continue the work
type: project
---

User's note: <the note, on one line>

## Goal

## Done

## Open decisions

## Next step

## Files touched
```

Put no double quote and no backslash in the title, so the `name` line stays valid. Leave the `User's note` line out when there is no note. Be specific and short: bullets, file paths, commands. Write `None` under a section with nothing to say. Keep the whole file under 8000 characters. Put no password, key or token in it.

## 3. Index the file

`MEMORY.md` in the memory folder is the index. If no line in it links to your file, add this line at its end and change nothing else:

```markdown
- [Handover: <title>](<file name>) - written by the session with /jois-session-handover
```

## 4. Save it to the Ledger

Call the `save_handover` tool of the Ledger's MCP server (`mcp__<server>__save_handover`). A tool can be listed by name only and not loaded. So before you call it missing, search your on-demand tools (ToolSearch) with a query that holds the server's name and `save_handover`. That search loads the tool, and it retries a server that failed to connect.

Call it with:

- `session_id`: `${CLAUDE_SESSION_ID}`
- `file_name`: the bare file name, with no folder
- `note`: the user's note on one line. Without a new one, use the file's `User's note` line, else an empty string.

If more than one connected server has `save_handover`, ask the user which Ledger to use before you call it.

## 5. Answer

Answer with one of these and nothing longer.

Saved, with the number and title the tool returned:

```text
Saved to the Ledger: follow-up FU-<number>,
"<title>" (handover).
Next: you can close this session. To carry on,
open Follow-ups and press Continue.
```

Not saved:

```text
Not added to Follow-ups: <why>.
Your note is kept in <file name>.
<what to do>
```

| What happened | why | what to do |
|---|---|---|
| The call cannot reach the server, or you were told that it failed to connect and the search finds no tool | the Ledger is not running | Start the Ledger, then type /jois-session-handover again. |
| You know of no such server and the search finds no `save_handover` | this session is not connected to the Ledger's MCP server | Connect its MCP server with /mcp, then type /jois-session-handover again. |
| The tool answered with an error | the error, in its own words | What the error asks for, then type /jois-session-handover again. |

If the file itself could not be written, say that nothing was saved, and why.
