---
name: jois-session-status
description: Print one short report of where this session stands, with what is done, running, next and waiting for the user. Runs only when the user types /jois-session-status.
argument-hint: "[names]"
disable-model-invocation: true
allowed-tools: Bash(node *read-status.mjs*)
metadata:
  version: "1.0.0"
  last_updated: "2026-12-30"
---

# /jois-session-status

Print one report of where this session stands. Write it yourself and change nothing. Start no agent, open no file and do no other work.

The names the user typed, empty when none was given: <names>$ARGUMENTS</names>

## 1. Choose the names

Take the names the user typed, else the slices, Features and changes that this session or a sub-session of it works on. Write each as `slice:<backlog>/<slice>`, `backlog:<backlog>` (all its slices and Features), `feature:<backlog>/<Feature>` or `change:<name>`, and quote one that holds spaces.

- When you do not know the kind or backlog of a name, run without names and show only the matching rows. Count the other rows in one line, and say which name matched nothing.
- When you do not know which names are yours, run without names and say that the report covers the whole project.

## 2. Run the script once

The skill folder is the base directory shown when this skill was loaded. Run this from the project folder with the Bash tool, also on Windows, because only that call is allowed without a question:

`node "<skill folder>/read-status.mjs" [<name> ...]`

## 3. Add what the conversation knows

- The goal, what waits for the user, each sub-session with its task and state, and any agreed order. The script may first print parts of the mission file: use them too.
- Change a change row to `running` only when this session, or a sub-session you know of, is building it.
- When the conversation holds an agreed order, move `next` to the first open item of that order. Give the row that lost it the plain state its detail shows.

## 4. Print the report

Use this order, in plain words that a person can follow without the conversation. Leave out a part that has nothing in it.

1. **Goal**, with the time from the first line of the script (`as of:`).
2. **Needs you**, as a numbered list.
3. **Sub-sessions**, one line each with its task and state.
4. **Slices**, the script's table.
5. **Planning**, the script's table.
6. **OpenSpec changes**, the script's table.
7. **Next step**, one only, with its reason.

Copy the tables as they are, apart from the changes above. Put what the `more:`, `not found:` and `note:` lines say under the tables, in plain words. End after the next step.

## Conflicts and missing sources

- **Git wins.** When the conversation or the mission file says something else than the script, show the script's state and name the difference in one line, such as that the mission file is out of date.
- **Name a missing source and never guess.** Say in one line which source could not be read and why, and show the parts you have. When the script fails, give its error and report only what the conversation holds, marked as not checked.
