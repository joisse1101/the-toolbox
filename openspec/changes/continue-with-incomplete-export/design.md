# Design

## Context

Step 5 of `write-issue.md` reads the bundle script's exit code. On 3 it asks for an export zip and ends the turn, and item 8 handles the reply. A zip that also fails the scan ends in another stop with no way out. `narrow-design-export-check` already limits exit code 3 to real gaps, so a question here is worth the user's time.

The change edits only the command's text. The bundle script writes its files before it exits with 3, so the files to continue with are already there.

## Goals / Non-Goals

**Goals:**
- No canvas can block an issue for good.
- A reader of the issue knows which file is incomplete.

**Non-Goals:**
- Repairing a file.
- A setting that remembers the choice.

## Decisions

### D1. One plain-text question with two numbered choices

The command prints the leftovers per file and then asks:

1. Continue with these files. The issue will say what is missing.
2. Give the path of a canvas export zip (Share > Export in claude.ai).

It ends the turn, as every other question of this command does. A path in the reply means choice 2. The command recommends choice 2 when a script is missing, because the export carries the canvas's own runtime, and choice 1 otherwise.

### D2. The choice is not the confirmation word

Step 7 still prints the draft and asks for its word. Continuing only lets the draft be written. This keeps the one rule that nothing is created without the word.

### D3. The gap is described in words

The body never holds a claude.ai link, so the design block describes what is missing, such as "its buttons do not show". The line goes after the table of files, one per incomplete file:

`Incomplete: <file> misses <what>, so do not take that part from the file.`

The reply in the conversation still names the exact reference, so the user can judge it.

## Risks / Trade-offs

- [A builder copies an incomplete screen] → The line stands in the block that tells them to build from the files, and the criterion leaves the part out.
- [The zip holds a claude.ai address] → It needs a sign-in to open, and the user saw it before choosing. The secret scan still runs.
