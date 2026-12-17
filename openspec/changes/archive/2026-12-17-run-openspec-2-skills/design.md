# Design

## Context

See proposal.md for why. What was seen on 2026-12-17, with OpenSpec 2.4.1 installed:

- `openspec update` writes the skills into a shared skills folder and links each folder into `~/.claude/skills/`.
- `~/.claude/commands/opsx/` keeps the 1.16 commands apply, archive, explore, propose, sync and update. It has no verify.
- The Glob tool found no file under `~/.claude/skills/openspec-*-change/`, while a shell listing showed the links and their `SKILL.md`.
- A `Read` of `~/.claude/skills/openspec-verify-change/SKILL.md` was refused: the user's `permissions.blockReadsOutsideWorkingDirectories` setting blocks every read outside the project.
- The session's list of available skills named `openspec-apply-change`, `openspec-verify-change` and `openspec-archive-change`.
- The 2.x skills read `operationGuidance` from `openspec instructions apply` and `openspec instructions archive`, take an optional change name, and list CRITICAL, WARNING and SUGGESTION issues.

## Goals / Non-Goals

**Goals:**

- The change form runs on OpenSpec 2 as installed by `openspec update`, and still on OpenSpec 1.

**Non-Goals:**

- Renaming `/opsx:*` in other commands' text or in the wiki's manual recipes.
- Removing the old 1.16 commands from `~/.claude/commands/opsx/`. They are the user's files, outside the repo.

## Decisions

### Check the session's skill list, not files

Claude Code shows each session the skills and commands it can start, and the Skill tool starts only those. The run counts a stage as installed when that list names `openspec-<stage>-change`, or `opsx:<stage>` for OpenSpec 1, and reads no file to decide it.

Two file checks were tried and rejected. Glob does not follow the links that OpenSpec 2 puts in `~/.claude/skills/`. A `Read` of the exact path follows the link, but it is refused when the user's settings block reads outside the project, as they do on the user's machine. A shell `ls` would need a new Bash permission and hits the same boundary. The skill list needs no permission and answers the real question: whether the Skill tool can start the stage.

### Prefer the skill over the command

When the list names both, the command is a leftover from OpenSpec 1, as on the user's machine, where `opsx/apply.md` and `opsx/archive.md` remain beside the 2.x skills. The skill is the current install, so the run starts the skill. The run remembers per stage which name it found, and uses that name for every start of the stage in the run.

### Keep the stage names in the other requirements

The spec's other requirements say `opsx:apply`, `opsx:verify` and `opsx:archive`. Rewriting them all would touch nine requirements for a naming change. Instead, the requirement on driving the stages says that those names mean the stage, started as the finding requirement says. The command text uses the stage words apply, verify and archive, and names both forms once.

## Risks / Trade-offs

- **A user's own skill named `openspec-verify-change`** would be taken for OpenSpec's. → The name is OpenSpec's own, so a clash is unlikely, and the run would only start it.
- **The skill list can be shortened** when a session has many skills, but the names stay; only long descriptions are cut. → The run matches the name only.
- **OpenSpec may rename the skills again.** → The run then says the stage is missing and names the two names it looked for, so the fix is visible.
