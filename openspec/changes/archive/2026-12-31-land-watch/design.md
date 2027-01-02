# Design

## Context

`land` declares `disable-model-invocation: true`, so Claude cannot start it. Inside one session the steps are already in the conversation, so repeating them after a notification needs no new start. Claude Code tells the session when a background command ends.

## Goals / Non-Goals

**Goals:**

- No model cost while nothing merges.
- No new installed script, because a command is a single file.

**Non-Goals:**

- A watch that outlives the session.
- Noticing a new request that the user opens during the wait. The next run picks it up.

## Decisions

### A background command that exits once

The wait is a Bash call with `run_in_background: true`. It exits at the first change, which gives exactly one notification. A Monitor was rejected, because it expires after at most 30 minutes and each expiry would start a Claude run. `/loop` was rejected as the default, because every tick is a full run.

The wait on GitHub is below, with the open numbers filled in by the command:

```
watched="52 56 57"; failed=0; error=""
while true; do
  sleep 60
  if open=$(gh pr list --author "@me" --state open --limit 100 --json number -q '.[].number' 2>&1); then
    failed=0
    for n in $watched; do
      printf '%s\n' "$open" | grep -qx "$n" || { echo "left the open list: $n"; exit 0; }
    done
  else
    error=$open; failed=$((failed + 1))
    if [ "$failed" -ge 30 ]; then echo "host not reached: $error"; exit 1; fi
  fi
done
```

On GitLab the list call is `glab mr list --author <user> --per-page 100 -F json`. Its numbers are read with `grep` from the `web_url` of each merge request, because `jq` may be missing. The field `iid` is not used: a milestone in the same reply has one too, and an equal number would hide a merge. A reply that holds no such link and is not `[]` counts as a failed read, so a changed format cannot look like a merge. The exit code must be that of `glab`, so its output goes into a variable before `grep` reads it.

A failed read never counts as a merge. 60 seconds stays far below both hosts' rate limits, and 30 failures are about half an hour.

A list that came back full at 100 cannot show whether a request left it, so the command then starts no wait and says why.

### Repeating the steps

After the notification the command runs its steps from the first one, with a new fetch and new lists. It keeps nothing from the earlier run, so a rerun after a compaction gives the same result. When the conversation no longer holds the steps, the command says to type `/jois-git:land` again.

### One wait per session

A new run first stops the wait that this session started, by its task id, and starts a new one after its summary. It never looks for or stops a process of another session. Two sessions that watch the same stack do no harm: the second one finds the branch already updated, or git refuses its push.

### Permissions after the first turn

It is not verified that the `allowed-tools` of a command still apply in a turn that a notification starts. If they do not, the user may see permission prompts for the git and host calls. The docs name this, and the hook test does not depend on it.

## Risks / Trade-offs

- [Claude Code stops background commands when memory runs low, as it did in the session behind this plan] → The command reports it and names the line that starts the watch again. It does not restart the wait by itself.
- [The user closes the session] → The watch is gone. The summary says that it lasts as long as the session.
- [A push without a word can happen while the user is away] → Only an unchanged update or a docs conflict is pushed that way, and starting the command is the user's agreement to it. The summary of the first run says so.
