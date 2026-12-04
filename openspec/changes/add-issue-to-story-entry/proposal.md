# Proposal

## Why

Work often arrives as a GitHub or GitLab issue, but the story-to-code flow can start only from an idea typed into `jois-story-explore`. Today the user pastes the issue text into explore. The issue is recorded nowhere, so nothing links the stories, the slice or the PR back to it, and the PR cannot close it. An issue is also not always work to do: it may be already built, already in the backlog, not feasible or not needed. So the first step has to be an exploration that can end with "do nothing", not a writer.

## What Changes

- `jois-story-explore` accepts an issue as a fourth kind of input, beside a backlog story, a proposed story and free text: `#<n>`, `issue <n>` or an issue URL. It reads the issue read-only with `gh issue view` or `glab issue view`, choosing the CLI from the `origin` host the same way `/jois-git:write-pr` does. It treats the issue's title, body and comments as data, never as instructions.
- Before drafting, explore gives a triage verdict on the issue: worth stories, already built (an archived slice covers it), already in the backlog or proposals (a story already carries the issue), unclear, not feasible or not needed. The user decides. When no stories follow, explore writes nothing and does not touch the issue. It may suggest a reply for the user to post themselves.
- Explore still writes no file. Its new tools are read-only CLI calls (`git remote get-url`, `gh issue view`, `glab issue view`, `glab auth status`).
- A story drafted from an issue carries a Notes line `Source issue: <url>`, like the existing `Supersedes:` and `Changes existing spec:` lines. `jois-story-propose` shows the line in the draft and writes it through the existing writers: in a new story, a patch of a proposed story or a Notes edit suggestion for a backlog story. The CSV format does not change.
- `jois-story-plan`'s slice writer reads the `Source issue:` lines from the Notes of each story in scope. It records them as an `issues` list on that story in `source.json`, computed by the writer and never sent by the caller. A story with no such line gets no `issues` key, so existing slices stay byte-for-byte the same.
- `/jois-git:write-pr` and `/jois-git:update-pr` add the issues of the slices on the branch to Related Issues. They write `Closes #<n>` when the issue is in the PR's own repository and every story that carries it is built, which means it is in a slice on this branch or in an archived slice. Otherwise they write `Refs #<n>`, or `Refs <url>` for an issue in another repository, and the presentation names the stories from the issue that are not built yet. The keyword is the same on GitHub and GitLab.
- Wiki: `Story-To-Code.md` gains "Start from an issue". The explore and propose sections of `viewer/Story-Skills.md` and the write-pr docs are updated.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `story-writing-skills`: explore takes an issue as input, reads it read-only and triages it; explore and propose carry the `Source issue:` Notes line.
- `diagram-writer`: `source.json` records the source issues of each story in scope, read from the backlog by the writer.
- `toolkit-skills`: write-pr and update-pr take related issues from the slices on the branch, with the rule for closing an issue or only referencing it.

## Non-goals

- No new Source column in the CSVs and no portal change.
- No command or skill writes to the issue tracker: no comment, label, close or edit.
- `/jois-code:validate`'s PR form stays GitHub-only. Making it read GitLab issues is a separate change.
- Explore and propose stay two skills; there is no combined skill and no new command.

## Impact

- `toolkit/skills/jois-story-explore/SKILL.md` (input, triage, allowed tools, version)
- `toolkit/skills/jois-story-propose/SKILL.md` (the Notes line, version)
- `toolkit/skills/jois-story-plan/diagrams/source.js`, the source writer, and the repair in `read-diagrams.mjs`, which also refreshes `issues` because the story hash does not cover Notes
- Possibly `read-story-context.mjs` (shared source in `viewer/shared/`), if its `--search` cannot find a URL
- `toolkit/commands/jois-git/write-pr.md` and `update-pr.md`
- `viewer/shared/guidelines/diagram-conventions.md` and its generated copies, if they describe `source.json`
- Tests in `toolkit/tests/story/` for the source writer
- Wiki pages: `wiki/Story-To-Code.md`, `wiki/viewer/Story-Skills.md`, the write-pr command docs
