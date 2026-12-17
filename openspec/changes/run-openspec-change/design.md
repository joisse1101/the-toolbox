# Design

## Context

`toolkit/commands/jois-code/run.md` drives one slice: it rereads the slice folder before each stage, starts `/jois-code:apply`, `/jois-code:validate` and `/jois-code:archive` with the Skill tool, caps fix rounds at two and ends at write-pr's confirmation word. Its `allowed-tools` hold no commit or push, so a stage does that work.

For an OpenSpec change the stages are OpenSpec's own: `opsx:apply`, `opsx:verify` and `opsx:archive`. This toolkit shapes them only through the guidance blocks that `/jois-init:opsx` and `/jois-init:docs` write into `openspec/config.yaml`. The apply block already commits a finished group without the word on a feature branch. The archive block still says to name the word and end the turn, so an unattended archive is impossible today.

`opsx:verify` is part of OpenSpec's optional workflows. The user's profile lists propose, explore, apply, update, sync and archive, so verify is not installed yet. The user chose it over `/jois-code:validate change` (see Decisions).

## Goals / Non-Goals

**Goals:**

- One command takes one change from unticked tasks to an archived, committed change on a feature branch, asking the user only where a person is needed.
- A stopped run resumes by being run again, with no state kept in the conversation.
- The slice form behaves exactly as before.

**Non-Goals:**

- Several changes in one run, or stacked branches. That is the third change.
- Pushing, opening a PR or merging. The user does these after review.
- Turning on `opsx:verify` for the user, or changing `/jois-init:opsx` so that it offers to.

## Decisions

### The run uses `opsx:verify`, not `/jois-code:validate change`

Verify is OpenSpec's own check and reads the code against the change's tasks, specs and design. It reports CRITICAL, WARNING and SUGGESTION issues. Validate's change form tests each scenario in a throwaway checkout, which is stronger but costs more. On toolkit changes it often ends `Validated: partly`, because a scenario that only instructs Claude is `could not test`, so the run would rarely reach archive by itself. The user picked verify. Validate stays available by hand.

Alternatives considered: validate with archive on `partly`, and both checks in a row. The user chose verify alone.

### Verify writes no file, so it is run again on resume

The slice run knows from `validation.md` whether the code was checked at the current commit. Verify only prints, so the change folder cannot show an earlier pass. A resumed run with every task ticked therefore starts verify again. Verify is read-only and cheaper than validate, so the repeat costs little. The run does not write verify's output to a file of its own, because that would be a second result format to keep in step with OpenSpec's.

As a consequence, the final summary lists the warnings and suggestions only from a verify of the same run. A run that resumes after archive says verify's output was not recorded.

### Critical issues become a fix group in `tasks.md`

`opsx:apply` works from unticked tasks and has no fix mode, so a fix needs a task. For each fix round the run appends one group:

```
## <n>. Fix round <r> (from opsx:verify)

- [ ] <n>.1 Fix: <issue>, in <file>
- [ ] <n>.<k> Run the project's test commands and fix any failure
```

The last task keeps the rule of `openspec/config.yaml` that the last group ends with the test task. The run writes only this append and `decisions.md`, so its `allowed-tools` add `Write` and `Edit` for `openspec/changes/*/tasks.md` and `openspec/changes/*/decisions.md` alone. The fix group stays in the archived change as a record.

The cap of two rounds restarts in each run, as in the slice run. Counting fix groups in `tasks.md` would carry the cap across runs, but a user who reruns after a stop has looked at the issue, so a fresh count is the expected behaviour.

### The run mode reaches archive through its argument

The run starts `opsx:archive` with `<name> run`. The archive guidance tells the session to drop a trailing `run` before reading the change name, and only then to sync the delta specs without asking and commit without the word. The mode lives in that one call's argument and never in a file, so a later manual `/opsx:archive` cannot pick it up by mistake. The Task Agent wiki page states the same reasoning for apply's mode words.

A marker file in the change folder was rejected for that reason: a stopped run would leave it behind.

### How the run checks that the stages are installed

OpenSpec installs its workflows as commands or as skills, globally or per project. The run looks with Glob for `opsx/verify.md` under `~/.claude/commands/` and `.claude/commands/`, and for `openspec-verify-change/SKILL.md` under `~/.claude/skills/` and `.claude/skills/`, before the first stage, and the same for apply and archive. The slice run already checks `~/.claude/skills/jois-story-plan/` this way. Relying on the Skill tool to refuse would let apply commit work before the run found out that verify is missing.

### Picking the stage and the base branch

- An unticked task means `opsx:apply`.
- All tasks ticked and the change still under `openspec/changes/<name>/` means `opsx:verify`.
- A verify of this run with no CRITICAL issue means `opsx:archive`.
- A folder `openspec/changes/archive/<date>-<name>/` that `git log <base>..HEAD` touches means the final summary.
- An archived folder that this branch did not add means the change was archived elsewhere, and the run stops.

The base is `main`, or `master` when there is no `main`. The run adds `git log` to `allowed-tools` for this and for the summary's commit list.

### Questions the run answers for archive

In run mode, the run gives `opsx:archive` three answers. It names the change when archive asks which one. It answers yes to syncing the delta specs. It skips the commit confirmation. Each answer is a `decisions.md` bullet. Every other question, including a warning about incomplete artifacts, goes to the user.

### The commit rule names the one new case

The Apply flows section of `jois-git-commit-hygiene.md` adds one bullet: `opsx:archive` started by `/jois-code:run` commits the archived change. It does not restate the conditions, which live in the archive guidance. A manual `/opsx:archive` keeps the word.

The `toolkit-coding-standards` requirement "Opsx commands defer to the commit rule" still says `opsx:apply` always asks for the word, though the apply guidance has not done so for some time. This change rewrites it to name both permitted cases, so the spec matches the guidance.

### The model pair is a reminder only

A command cannot set the session model for more than one turn, and the advisor is the user's `/advisor` setting. The run says once at the start that a Sonnet session with an Opus advisor suits one change, and goes on. It does not ask, because the run would have no way to act on the answer.

## Risks / Trade-offs

- **Verify's output format belongs to OpenSpec.** A new OpenSpec version could rename the severity words. → The run reads the CRITICAL, WARNING and SUGGESTION labels. When it cannot find them, it stops and shows the output rather than guessing.
- **Verify only reads code.** It can miss a bug that a test would catch. → The last group of every change, and every fix group, runs the project's test commands. A user who wants the stronger check runs `/jois-code:validate change <name>` by hand before starting the run, because validate refuses an archived change.
- **An installed copy can be out of step.** An old commit rule makes the run's archive ask for the word, and an old archive block in a project's `config.yaml` does the same. → The final summary says to reinstall the toolkit and rerun `/jois-init:opsx` together. A run's archive that asks for the word is a stop, not a failure.
- **`opsx:archive` may read `<name> run` as the change name.** → The guidance says to drop the trailing word first. If archive still asks which change, the run answers with the name and logs it.

## Migration Plan

Install the changed run, the commit rule and the archive guidance together: `Install-Toolkit.ps1` for the command and the rule, then `/jois-init:opsx` in each project to replace the archive block. Turn on verify with `openspec config profile`, then `openspec update`. To roll back, reinstall the previous toolkit and rerun `/jois-init:opsx`, which puts back the block that always asks for the word.
