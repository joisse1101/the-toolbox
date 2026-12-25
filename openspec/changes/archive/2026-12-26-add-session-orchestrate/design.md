# Design

## Context

Past sessions of the user show how the split works today and where it fails:

- The Claude desktop app offers `start_session` (title, brief, background, shared folder or own worktree, a wake-up when a turn ends), a tool that lists sessions, and `SendMessage` to a session. These tools are listed by name and must be loaded first. A terminal session does not have `start_session`.
- A message that opens with another skill's command loads that skill into the main session, which then follows it. Two restarts in a row look like this case.
- The main session is woken at the end of every sub-session turn. It answered nearly each one with a status note.
- A sub-session in its own worktree left git-ignored files behind that had to be copied by hand.
- A message to an archived session is refused.
- The most useful main session was lost at a clear, because its picture of the mission lived only in the conversation.

## Goals / Non-Goals

**Goals:**

- One command that gives the working style without a prompt to retype.
- A mission that survives a clear, a compaction or a crash with no step before it.

**Non-Goals:**

- A script, a background service or a hook.
- Unattended work. The user answers in the sub-sessions.
- Several missions in one folder at the same time. Another worktree can hold another mission.

## Decisions

**A skill, started only by the user.** It sits beside `jois-session-handover` in the `session` domain. A rule that loads in every session was the alternative, but it would cost context everywhere and push ordinary sessions to split. The command comes first and the task list is its argument, so skill names in the list stay plain text.

**Instructions only, short.** Claude Code keeps an invoked skill through a compaction only up to a size limit, so the file stays under about 130 lines, with the standing rules at the top. The mission file repeats, on its first line, the command that resumes it.

**The mission file is written as work happens, not at the end.** `/jois-session-handover` needs the user to remember it before a clear. A file that is updated after each decision is right at any moment. It lives in `.scratch/orchestrate/`, because the `jois-env-stay-in-repo` rule puts working files there and git ignores it. That rule also says to remove such files when the work is done; the skill says that the mission is not done until the user says so.

**The file is a claim, not the truth.** On resume the session checks it against git, the requests on the host and the sessions, because sub-sessions keep working after a clear.

**Do not rely on old wake-ups.** It is unknown whether a sub-session started before a clear still reports to the new main session. The resume step therefore looks up each session named in the file and asks a running one for its state. This works in both cases. The file records each sub-session's title and id.

**Shared folder by default, worktree for code.** Planning needs the uncommitted and git-ignored files, and the one-writer rule prevents clashes. Code changes run tests and commits, which need their own checkout.

**Name tools by what they do.** The skill says "a tool that starts a session, such as `start_session`", and tells the session to search its on-demand tools. The prefix of the tool names belongs to the app and may change.

**The model of a sub-session is the configured one.** The skill passes none, so the user's setting and the `jois-env-subagents` rule still decide.

**Test live what can run headless.** Text tests check the skill's fixed parts. Headless Sonnet runs in a mock repo check the paste fallback, the resume and the correction of an old file. `start_session` exists only in the desktop app, so the user tries that path after installing.

## Risks / Trade-offs

- [The main session drifts back into doing the work] → The standing rules come first in the file and name the two typical slips: running a named skill and reading sources in depth.
- [The mission file goes stale when an update is skipped] → Resume checks it against the real state.
- [Silence hides a stuck sub-session] → "Blocked" and "needs you" are always reported, and "what's next?" gives the full state.
- [The desktop path is not tested before the merge] → The final report says so and gives the user a short check to run.
- [Headless runs leave folders under `~/.claude/projects/`] → List them in the report and delete nothing there without asking.
