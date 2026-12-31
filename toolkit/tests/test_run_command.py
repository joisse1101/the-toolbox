import re
from pathlib import Path

import pytest

import check_toolkit

TOOLKIT = Path(__file__).resolve().parents[1]
COMMAND = TOOLKIT / "commands" / "jois-code" / "run.md"

ALLOWED_TOOLS = [
    "Skill",
    "Read",
    "Glob",
    "Write(**/slices/*/decisions.md)",
    "Edit(**/slices/*/decisions.md)",
    "Write(**/openspec/changes/*/tasks.md)",
    "Edit(**/openspec/changes/*/tasks.md)",
    "Write(**/openspec/changes/*/decisions.md)",
    "Edit(**/openspec/changes/*/decisions.md)",
    "Write(**/openspec/changes/archive/*/decisions.md)",
    "Edit(**/openspec/changes/archive/*/decisions.md)",
    "Bash(git status:*)",
    "Bash(git rev-parse:*)",
    "Bash(git branch --show-current:*)",
    "Bash(git log:*)",
    "Bash(git diff:*)",
    "Bash(git switch:*)",
    "Bash(git restore --source=*)",
    "Bash(git add:*)",
    "Bash(git commit:*)",
    "Bash(git merge-base:*)",
    "Bash(git range-diff:*)",
    "Bash(git rev-list:*)",
    "Bash(git ls-tree:*)",
    "Bash(git worktree list:*)",
    "Bash(openspec validate:*)",
    "Bash(openspec list:*)",
    "Bash(node *jois-story-plan*read-diagrams.mjs*)",
    "AskUserQuestion",
]


def _text():
    return COMMAND.read_text(encoding="utf-8").replace("\r\n", "\n")


def _frontmatter():
    return _text().split("---", 2)[1]


def _allowed_tools():
    line = next(line for line in _frontmatter().splitlines() if line.startswith("allowed-tools:"))
    return [tool.strip() for tool in line.split(":", 1)[1].split(", ")]


def _section(title):
    return _text().split(f"\n## {title}\n", 1)[1].split("\n## ", 1)[0]


# Front matter

def test_front_matter_omits_the_manual_only_flag():
    assert "disable-model-invocation" not in _frontmatter()


def test_run_is_on_the_model_startable_list():
    assert "commands/jois-code/run.md" in check_toolkit.MODEL_STARTABLE_COMMANDS


def test_description_says_when_claude_may_start_run():
    assert 'description: "Start only when the user asks or from /jois-code:take-it-away.' in _frontmatter()


def test_approved_is_not_a_change_name():
    part = _changes_part("Finding the names")
    assert "When the first word after it is `--approved`" in part
    assert "it is not a change name" in part
    assert "Only `/jois-code:take-it-away` passes it" in part


def test_approved_order_is_shown_without_a_question():
    part = _changes_part("The order question")
    assert "With `--approved`, show the same facts, ask nothing and go on" in part


def test_allowed_tools_are_exactly_the_listed_ones():
    assert _allowed_tools() == ALLOWED_TOOLS


def test_metadata_is_present():
    assert re.search(r'version: "\d+\.\d+\.\d+"', _frontmatter())
    assert "last_updated:" in _frontmatter()


def test_no_push_tool_and_commit_only_for_the_two_listed_kinds():
    for tool in _allowed_tools():
        assert "git push" not in tool
    assert "Never run `git push`, open a PR or merge one" in _text()
    rules = _changes_part("Rules of the changes form")
    assert "two kinds of commit itself" in rules
    assert "\"Committing what a stage leaves uncommitted\" and the work-in-progress commit" in rules
    assert "Never use `git commit` for anything else" in rules


def test_check_toolkit_passes():
    assert check_toolkit.check_toolkit(TOOLKIT) == []


# Slice finding

def test_slice_forms_follow_apply_and_ask_when_unclear():
    finding = _section("Finding the slice")
    assert "same forms as `/jois-code:apply`" in finding
    assert "AskUserQuestion" in finding and "Never guess" in finding
    assert "run no stage until the user answers" in finding
    assert "`.trees/`" in finding and "`sample/`" in finding


def test_reduced_slice_with_an_old_tested_commit_runs_no_stage_and_names_the_restore():
    before = _section("Before the first stage")
    assert "holds `ARCHIVED.md` and no `tasks.md`" in before
    assert "When it is not current, or there is no tested commit" in before
    assert "remove-working-files.mjs <backlog> <slice> --restore" in before
    assert "run no stage and stop" in before


def test_reduced_slice_with_a_current_record_goes_to_update_pr_then_write_pr():
    before = _section("Before the first stage")
    loop = _section("The loop")
    assert "When it is current, skip steps 2 to 4" in before
    assert "start the PR stage" in before
    assert "when its tested commit is current, the stage is update-pr" in loop
    assert "holds `review-comments.md` or the slice is reduced" in loop
    assert "reports that the branch has no open PR, start `jois-git:write-pr` instead" in loop


def test_a_reduced_slice_is_found_through_archived_md():
    finding = _section("Finding the slice")
    for glob in ("`**/<backlog>/slices/**/<slice>/ARCHIVED.md`", "`**/<word>/slices/**/ARCHIVED.md`",
                 "`**/slices/**/<word>/ARCHIVED.md`", "`**/slices/**/ARCHIVED.md`"):
        assert glob in finding


def test_currency_rule_ignores_deleted_working_files_but_not_edited_ones():
    loop = _section("The loop")
    assert "as `git diff --name-only --diff-filter=D <commit> HEAD` lists them" in loop
    assert "An edit to a `designs/` copy or to a working file other than `tasks.md` counts as a change" in loop


# Stage choice

def test_each_stage_is_picked_from_the_folder():
    loop = _section("The loop")
    assert "Reread the folder" in loop
    assert "Which command is next" in loop
    assert "A task in `tasks.md` is not ticked" in loop
    assert "| apply |" in loop and "| validate |" in loop and "| archive |" in loop and "| write-pr, or update-pr when" in loop
    assert "`Validated: no`" in loop and "`Tested commit:`" in loop
    assert "`Validated: yes` at a current commit" in loop


def test_stages_start_with_the_skill_tool_and_run_or_fix_words():
    loop = _section("The loop")
    assert "`jois-code:apply` with the argument `slice <backlog>/<slice> run`" in loop
    assert "`jois-code:archive` with the argument `slice <backlog>/<slice> run`" in loop
    assert "`jois-code:validate` with the argument `slice <backlog>/<slice>`" in loop
    assert "`jois-git:write-pr`" in loop
    assert "Never hand a stage to a subagent" in _section("Rules")


def test_run_never_commits_or_implements():
    assert "never implement a task, write a wiki page or commit" in _section("Rules")


# Artifact tool

def test_artifact_tool_is_checked_only_for_artboards_with_no_copy():
    before = _section("Before the first stage")
    assert "Read the `copies:` section of the step 3 output" in before
    assert "only when that section reports a `no copy` artboard" in before
    assert "name each artboard with `no copy`" in before
    assert "`Artifact` tool" in before
    assert "interactive session" in before
    assert "or whose artboards all have a copy, needs no such tool" in before


def test_artifact_check_names_both_read_ways_and_stops_only_with_neither():
    before = _section("Before the first stage")
    step = before.split("4. **Artifact tool.**", 1)[1].split("\n5. ", 1)[0]
    assert "`Artifact` tool or `mcp__claude-artifacts__read_file`" in step
    assert "When it has neither, run no stage" in step
    assert "A session with only `mcp__claude-artifacts__read_file` does not stop" in step


# Fix rounds

def test_fix_rounds_are_capped_at_two():
    fixing = _section("Fixing failed claims and review comments")
    assert "`slice <backlog>/<slice> fix`" in fixing
    assert "fewer than two fix rounds" in fixing
    assert "after the second round" in fixing
    assert "name each such claim with its evidence" in fixing
    assert "before archive" in fixing


def test_fix_round_is_logged():
    assert "fix round <n>" in _section("Decision log")


# Stops

def test_each_stop_is_listed():
    stops = _section("Stops")
    assert "The slice is stale" in stops and "`jois-story-plan`" in stops
    assert "`could not test`" in stops
    assert "`blocked:`" in stops
    assert "question the run has no default for" in stops
    assert "still `not met`" in stops
    assert "confirmation word" in stops and "push nothing" in stops
    assert "leaves" in stops or "changes nothing in the slice folder" in stops


def test_stale_check_runs_before_any_stage():
    before = _section("Before the first stage")
    assert "read-diagrams.mjs <backlog> --slice <slice>" in before
    assert "`STALE`" in before


def test_only_listed_questions_are_answered():
    rules = _section("Rules")
    assert "apply keeps earlier edits" in rules
    assert "archive approves its own map and diffs" in rules
    assert "Every other question goes to the user" in rules


def test_final_stop_names_reinstall_and_no_cleanup_reminder():
    stops = _section("Stops")
    assert "cleanup" not in _text()
    assert "Install-Toolkit.ps1" in stops


# Decision log

def test_entry_format_matches_apply_and_archive():
    log = _section("Decision log")
    assert "- <stage>: <question> | <options> | <choice> | <reason>" in log
    apply = (TOOLKIT / "commands" / "jois-code" / "apply.md").read_text(encoding="utf-8")
    archive = (TOOLKIT / "commands" / "jois-code" / "archive.md").read_text(encoding="utf-8")
    assert "<question> | <options> | <choice> | <reason>" in archive
    assert "- apply: earlier edits found | keep or stop | keep |" in apply


def test_no_file_when_nothing_was_decided():
    log = _section("Decision log")
    assert "Create the file only for the first bullet" in log
    assert "write no file" in log
    assert "writes no other file" in log


def test_earlier_bullets_are_kept():
    assert "never drop an earlier bullet" in _section("Decision log")


def test_files_section_links_the_file_table():
    body = _section("Files this command writes")
    links = re.findall(r"\]\(([^)]*plans-files\.md)\)", body)
    assert len(links) == 1
    assert (COMMAND.parent / links[0]).resolve().exists()
    assert "`decisions.md`" in body


def test_write_pr_row_comes_before_the_stale_validation_row():
    loop = _section("The loop")
    rows = [line for line in loop.splitlines() if line.strip().startswith("|")]
    stages = [line.rsplit("|", 2)[1].strip() for line in rows[2:]]
    assert stages == [
        "apply in fix mode",
        "apply",
        "write-pr, or update-pr when the folder holds `review-comments.md`",
        "validate",
        "archive",
    ]
    assert "records the same tested commit as `validation.md`" in rows[4]
    assert "Archive's own commit moves `HEAD`" in loop


def test_could_not_test_stops_before_any_fix_round():
    fixing = _section("Fixing failed claims and review comments")
    assert "holds both `not met` and `could not test` claims, stop on the `could not test` claim" in fixing
    assert "start no fix round" in fixing


def test_files_section_says_archive_removes_decisions_md():
    body = _section("Files this command writes")
    assert "`/jois-code:archive` removes `decisions.md`" in body
    assert "after a local backup" in body


def test_a_stage_ending_does_not_end_the_run():
    text = (TOOLKIT / "commands" / "jois-code" / "run.md").read_text(encoding="utf-8")
    assert "That ends the stage, not the run." in text
    assert "Do not end the turn" in text
    assert "Only the Stops section ends the run." in text


def test_apply_and_archive_hand_back_to_the_run_in_run_mode():
    apply = (TOOLKIT / "commands" / "jois-code" / "apply.md").read_text(encoding="utf-8")
    archive = (TOOLKIT / "commands" / "jois-code" / "archive.md").read_text(encoding="utf-8")
    assert "`apply done: back to /jois-code:run`" in apply
    assert "`archive done: back to /jois-code:run`" in archive


# Review comments

def test_review_row_is_the_first_row_of_the_stage_table():
    loop = _section("The loop")
    rows = [line for line in loop.splitlines() if line.strip().startswith("|")]
    assert "`review-comments.md` holds a bug or quality entry with the status `open`" in rows[2]
    assert rows[2].rsplit("|", 2)[1].strip() == "apply in fix mode"
    assert "review row comes first" in loop


def test_step_one_reads_review_comments_when_it_exists():
    loop = _section("The loop")
    step = loop.split("1. **Reread the folder.**", 1)[1].split("2. **Pick the stage.**", 1)[0]
    assert "`review-comments.md`" in step and "each when it exists" in step


def test_review_rounds_share_the_cap_of_two_with_not_met_rounds():
    loop = _section("The loop")
    fixing = _section("Fixing failed claims and review comments")
    assert "same total" in loop
    assert "share one cap of two per run" in fixing
    assert "An open bug or quality entry of `review-comments.md`, with fewer than two fix rounds done" in fixing
    assert "still `open` after the second round" in fixing
    assert "name each such entry with its evidence" in fixing
    assert "Two fix rounds are done (claims and review comments together)" in _section("Stops")


def test_review_row_holds_only_below_two_fix_rounds():
    loop = _section("The loop")
    row = [line for line in loop.splitlines() if line.strip().startswith("|")][2]
    assert "with the status `open`, and fewer than two fix rounds are done this run" in row


def test_cap_stop_names_the_way_out_and_replied_counts_as_done():
    fixing = _section("Fixing failed claims and review comments")
    cap = next(line for line in fixing.splitlines() if "still `open` after the second round" in line)
    assert "run `/jois-code:triage` to decline the entry (it becomes `replied`, which counts as done), or to fix it by hand" in cap
    assert "An entry with the status `replied` or `fixed` is done: the run starts no fix for it" in fixing


def test_up_to_date_update_pr_is_a_final_stop_without_a_word():
    stops = _section("Stops")
    lines = [line for line in stops.splitlines() if line.startswith("- ")]
    assert lines[-1].startswith("- update-pr reports that the PR is up to date and names no confirmation word")
    assert "the run ends there" in lines[-1]
    assert lines[-2].startswith("- write-pr or update-pr shows its result")


def test_review_round_is_logged():
    log = _section("Decision log")
    assert "review-comments.md holds open entries | fix or stop | fix round <n>" in log


def test_pending_story_change_stops_the_run_and_names_the_entry():
    loop = _section("The loop")
    stops = _section("Stops")
    assert "story-change entry with the status `open` or `proposed`" in loop
    assert "start no stage" in loop
    assert "story-change entry that is `open` or `proposed`: name the entry" in stops
    assert "redrawn with `jois-story-plan`" in stops
    assert "`/jois-code:triage` must be run again" in stops
    assert "A new-scope entry starts no fix and stops nothing" in loop


def test_missing_review_file_leaves_the_old_behaviour():
    loop = _section("The loop")
    assert "The file may be missing, and then the row never holds" in loop


def test_files_section_names_review_comments_as_read_only_and_removed():
    body = _section("Files this command writes")
    assert "only reads `review-comments.md`" in body
    assert "removes `decisions.md` and `review-comments.md`" in body
    assert "never writes it" in _section("Decision log")


# PR stage

def test_pr_stage_chooses_update_pr_when_review_comments_exist():
    loop = _section("The loop")
    assert "`jois-git:update-pr`, when the slice folder holds `review-comments.md`" in loop
    assert "`jois-git:write-pr`. It shows the PRs" in loop


def test_update_pr_falls_back_to_write_pr_when_no_open_pr():
    loop = _section("The loop")
    assert "reports that the branch has no open PR, start `jois-git:write-pr` instead" in loop


def test_final_stop_covers_both_pr_commands_and_pushes_nothing():
    stops = _section("Stops")
    assert "write-pr or update-pr shows its result and names its confirmation word" in stops
    assert "end the turn there and push nothing" in stops
    rules = _section("Rules")
    assert "opening or refreshing the PR happen only inside write-pr or update-pr" in rules
    assert "makes no host call itself" in rules


def test_run_adds_no_host_call_to_allowed_tools():
    for tool in _allowed_tools():
        assert not tool.startswith(("Bash(gh", "Bash(glab"))


# Ending before the PR stage

def _no_pr():
    return _section("Running with --no-pr")


def test_no_pr_run_prints_ready_after_archive_and_starts_no_pr_stage():
    part = _no_pr()
    assert "Start neither write-pr nor update-pr" in part
    assert "once the slice is archived, its tested commit is current" in part
    assert "shows nothing of it uncommitted" in part
    assert "- `Ready: <backlog>/<slice>`" in part


def test_no_pr_run_on_a_current_reduced_slice_prints_ready_without_a_stage():
    part = _no_pr()
    assert "also for a reduced slice and when `review-comments.md` exists" in part
    assert "Where the run would start one, end with `Ready:` instead" in part


def test_run_without_no_pr_goes_on_to_the_pr_stage():
    loop = _section("The loop")
    assert "`jois-git:write-pr`. It shows the PRs" in loop
    assert "`jois-git:update-pr`, when the slice folder holds `review-comments.md`" in loop
    assert "`/jois-code:run slice <backlog>/<slice> --no-pr`" in _no_pr()
    assert "With it, this section overrides" in _no_pr()


def test_no_pr_question_without_a_default_ends_the_run_blocked():
    part = _no_pr()
    assert "Never call AskUserQuestion or wait for an answer" in part
    assert "nor in a stage it started" in part
    assert "Every other question is a stop" in part
    assert "`Blocked at <stage>: <reason or question>`, at every stop, those before the first stage included" in part
    assert "`apply`, fix mode included, `validate` or `archive`), or `checks`" in part
    assert "Wait for or stop every background agent" in part


def test_no_pr_run_uses_an_answer_from_decisions_md():
    part = _no_pr()
    assert "once the slice is settled, and again before you treat any question as a stop" in part
    assert "- take-it-away: <question> | <options> | <choice> | answered by the user before the run" in part
    assert "use its `<choice>` and log nothing new" in part


# Change form

def _change_form():
    # Not `_section`: the fix group template inside this form holds its own `## ` line.
    after = _text().split("\n## The change form\n", 1)[1]
    return after.split("\n## The changes form\n", 1)[0]


def _change_part(title):
    return _change_form().split(f"\n### {title}\n", 1)[1].split("\n### ", 1)[0]


def _changes_part(title):
    return _section("The changes form").split(f"\n### {title}\n", 1)[1].split("\n### ", 1)[0]


def test_change_word_hands_over_to_the_change_form():
    finding = _section("Finding the slice")
    assert "starts with the word `change` or `changes`, this is not a slice" in finding
    assert "follow \"The change form\" below" in finding
    assert "The command has three forms" in _text()
    part = _change_part("Finding the change")
    assert "The word `change` is required, so a bare word stays a slice name" in part
    assert "ask which one with AskUserQuestion, and run no stage until the user answers" in part


def test_change_checks_run_before_the_first_stage():
    part = _change_part("Before the first stage of a change")
    assert "`main` or `master`" in part and "detached HEAD" in part
    assert "openspec validate <name> --strict" in part
    assert "run no stage and stop" in part


def test_dirty_tree_stops_the_change_unless_resumed_or_archived():
    part = _change_part("Before the first stage of a change")
    check = part.split("5. **Clean tree.**", 1)[1]
    assert "an edit or an untracked file lies outside `openspec/changes/`" in check
    assert "name each such file, run no stage and stop" in check
    assert "When the branch is not `feat/<name>`" in check
    assert "On `feat/<name>` these files do not stop the run" in check
    assert "An archived change skips this check" in check


def _commit_part():
    return _change_part("Committing what a stage leaves uncommitted")


def test_change_loop_commits_before_the_archived_rows():
    loop = _change_part("The change loop")
    pointer = loop.index("first do \"Committing what a stage leaves uncommitted\"")
    assert pointer < loop.index("| The folder shows | Stage |")


def test_leftovers_are_committed_without_any_commit_guidance():
    part = _commit_part()
    assert "with or without the apply guidance, the archive guidance and the commit rule" in part
    assert "before you start verify" in part
    assert "Commit on the current branch" in part
    assert "Stage by explicit path" in part and "never push" in part
    assert "Never do it after a stage that reported `blocked:` or failed" in part


def test_no_commit_when_the_stage_committed_already():
    assert "because the stage committed already, make no commit" in _commit_part()


def test_resumed_run_with_every_task_ticked_commits_before_verify():
    assert "a rerun that finds every task ticked and the change's edits uncommitted" in _commit_part()


def test_uncommitted_archive_commits_the_folder_and_synced_specs():
    part = _commit_part()
    assert "after archive moved the change in this run" in part
    assert "its archived folder `openspec/changes/archive/<date>-<name>/`" in part
    assert "`openspec/specs/<capability>/spec.md` for each capability" in part


def test_run_commit_holds_no_other_change_folder():
    part = _commit_part()
    assert "every uncommitted file except other change folders, active and archived" in part
    assert "`git commit -m \"<type>(<scope>): <subject>\" -- <path> ...`" in part
    assert "keeps another change's folder out, even when its files are already staged" in part


def test_refused_commit_stops_the_run():
    assert "When a hook or git refuses the commit, stop and show its output" in _commit_part()
    assert "A hook or git refuses a commit" in _change_part("Stops of the change form")


def test_verify_not_installed_names_both_openspec_commands_and_runs_neither():
    part = _change_part("Before the first stage of a change")
    check = part.split("4. **Stages installed.**", 1)[1]
    assert "session's list of available skills" in check
    assert "names `openspec-<stage>-change` (OpenSpec 2) or `opsx:<stage>` (OpenSpec 1)" in check
    assert "Use no Glob and read no file for this" in check
    assert "Glob does not follow the links" in check
    assert "settings may block reads outside the project" in check
    assert "SKILL.md" not in check and "`Read`" not in check
    assert "whether the skill (OpenSpec 2) or the command (OpenSpec 1) was found" in check
    assert "take the skill when the list names both" in check
    assert "name the two names you looked for" in check
    assert "`openspec config profile` and then running `openspec update` from a folder that holds `openspec/`" in check
    assert "runs neither command" in check
    assert "Run neither `openspec config profile` nor `openspec update`" in _change_part("Rules of the change form")


def test_opus_session_is_suggested_once_without_asking():
    part = _change_part("Opus session")
    assert "Say once, before the checks, that an Opus session suits this run" in part
    assert "cannot set the session model" in part
    assert "Do not stop or ask because of the model" in part
    assert "/advisor" not in _text()


def test_stages_run_in_order_from_the_change_folder():
    part = _change_part("The change loop")
    assert "`openspec-apply-change` (OpenSpec 2) or `opsx:apply` (OpenSpec 1) with the argument `<name>`" in part
    assert "`openspec-verify-change` (OpenSpec 2) or `opsx:verify` (OpenSpec 1) with the argument `<name>`" in part
    assert "`openspec-archive-change` (OpenSpec 2) or `opsx:archive` (OpenSpec 1) with the argument `<name> run`" in part
    assert "Use the name found in \"Stages installed\"" in part
    rows = [line for line in part.splitlines() if line.strip().startswith("|")]
    stages = [line.rsplit("|", 2)[1].strip() for line in rows[2:]]
    assert stages == [
        "final summary",
        "stop: archived elsewhere",
        "apply",
        "verify",
        "archive",
    ]
    assert "Verify writes no file" in part
    assert "Never hand a stage to a subagent" in _change_part("Rules of the change form")


def test_fix_group_has_the_design_format_and_ends_with_the_test_task():
    part = _change_part("Reading verify and fixing it")
    assert "## <n>. Fix round <r> (from opsx:verify)" in part
    assert "- [ ] <n>.1 Fix: <issue>, in <file>" in part
    assert "- [ ] <n>.<k> Run the project's test commands and fix any failure" in part
    assert "one unticked task per CRITICAL issue" in part
    assert "Warnings and suggestions never become tasks" in part
    assert "cannot find them in the output, stop and show the output" in part


def test_fix_rounds_are_capped_at_two_per_run():
    part = _change_part("Reading verify and fixing it")
    assert "with fewer than two fix rounds done" in part
    assert "A CRITICAL issue after the second round: stop before archive" in part
    assert "restarts at zero in each run" in part
    stops = _change_part("Stops of the change form")
    assert "Two fix rounds are done and a CRITICAL issue is still reported" in stops


def test_archive_is_started_with_run_and_answers_are_logged():
    part = _change_part("Archive in run mode")
    assert "`openspec-archive-change` or `opsx:archive`, with the argument `<name> run`" in part
    assert "does two things without asking" in part
    assert "syncs the delta specs" in part
    assert "three things" not in part
    assert "It commits the archive" not in part
    assert "on a branch other than `main` or `master`" not in part
    assert "as it does in every mode" in part
    assert "old commit rule or old guidance blocks are installed" in part
    assert "Every other question goes to the user" in part
    assert "a failed check stops the run" in part


def test_change_decisions_live_in_the_change_folder():
    part = _change_part("Decision log of the change form")
    assert "`openspec/changes/<name>/decisions.md`" in part
    assert "- run: <question> | <options> | <choice> | <reason>" in part
    assert "- run: opsx:verify reported critical issues | fix or stop | fix round <n> | issues <short names> at commit <short hash>" in part
    assert "Create the file only for the first bullet" in part
    assert "never drop an earlier bullet" in part


def test_final_summary_names_write_pr_and_starts_no_pr_stage():
    part = _change_part("The final summary")
    assert "`git log --oneline <base>..HEAD`" in part
    assert "verify output was not recorded" in part
    assert "Each file left uncommitted" in part
    assert "`/jois-git:write-pr`" in part
    assert "never starts write-pr or update-pr" in part
    assert "`Install-Toolkit.ps1`" in part and "`/jois-init:opsx`" in part
    loop = _change_part("The change loop")
    assert "jois-git:write-pr" not in loop and "jois-git:update-pr" not in loop
    assert "end the turn there and push nothing" in _change_part("Stops of the change form")


def test_slice_sections_are_still_before_the_change_form():
    text = _text()
    assert text.index("\n## Resuming\n") < text.index("\n## The change form\n")
    for title in ("Rules", "Finding the slice", "Before the first stage", "The loop", "Stops"):
        assert _section(title)


# Unattended change form

def _unattended():
    return _change_part("Running with --unattended")


def test_description_names_the_unattended_flag():
    description = next(line for line in _frontmatter().splitlines() if line.startswith("description:"))
    assert "`--unattended`" in description


def test_unattended_question_without_a_default_is_a_stop_without_waiting():
    part = _unattended()
    assert "Never call AskUserQuestion or wait for an answer" in part
    assert "nor in a stage it started" in part
    assert "Every other question is a stop" in part


def test_unattended_run_uses_an_answer_from_decisions_md():
    part = _unattended()
    assert "again before you treat any question as a stop" in part
    assert "- take-it-away: <question> | <options> | <choice> | answered by the user before the run" in part
    assert "use its `<choice>` and log nothing new" in part


def test_unattended_run_with_no_name_stops_at_its_checks_and_asks_nothing():
    part = _unattended()
    assert "a missing change name included" in part
    assert "or `checks` when it started none" in part
    assert "Set a trailing `--unattended` aside" in _change_part("Finding the change")


def test_unattended_run_on_an_archived_change_ends_ready():
    part = _unattended()
    assert "once it is archived on this branch" in part
    assert "lists nothing but other changes' folders" in part
    assert "- `Ready: <name>`" in part
    assert "with nothing after it" in part


def test_unattended_run_with_a_failed_check_ends_blocked_at_checks():
    part = _unattended()
    assert "`Blocked at <stage>: <reason or question>`, at every stop, those before the first stage included" in part
    assert "`apply`, `verify` or `archive`), or `checks`" in part
    assert "Wait for or stop every background agent" in part


def test_unattended_run_logs_the_warnings_of_verify_before_archive():
    part = _unattended()
    assert "Before you start archive" in part
    assert "- run: opsx:verify left warnings | fix or leave | leave | <short names>" in part
    assert "Write no bullet when it reported none" in part


# Changes form

def test_changes_word_hands_over_to_the_changes_form():
    finding = _section("Finding the slice")
    assert "Look for no slice" in finding
    assert "For `changes`, follow \"The changes form\" below" in finding
    assert "one that starts with the word `changes` is always the changes form" in _text()
    assert _text().index("\n## The change form\n") < _text().index("\n## The changes form\n")


def test_changes_names_are_asked_for_when_missing():
    part = _changes_part("Finding the names")
    assert "The word `changes` is required" in part
    assert "ask which ones to run with AskUserQuestion, and start nothing until the user answers" in part
    assert "A start on `main`, `master` or a detached HEAD is accepted" in part


def test_each_change_follows_the_change_form():
    intro = _section("The changes form").split("\n### ", 1)[0]
    assert "Each change follows \"The change form\" above" in intro
    assert "Say the advice of \"Opus session\" once" in intro


def test_state_is_read_from_the_branch_then_the_tree_then_the_base():
    part = _changes_part("Where each change stands")
    assert "look at `feat/<name>` first, then the working tree, then the base" in part
    assert "git ls-tree --name-only" in part
    assert "merged: done, with nothing to do and no branch" in part
    assert "a `wip` commit never counts as done" in part


def test_depends_on_lines_name_the_dependencies():
    part = _changes_part("Depends on lines")
    assert "starts with `Depends on:` names, separated by commas" in part
    assert "A missing line or the value `none` means no dependency" in part
    assert "counts as met only when it is archived on the base" in part


def test_each_check_stops_before_anything_changes():
    part = _changes_part("Checks before the first stage")
    assert "before the run changes anything" in part
    assert "create no branch and start no stage" in part
    for condition in (
        "A needed stage is not installed",
        "A named change does not exist",
        "fails `openspec validate <name> --strict`",
        "neither named nor archived on the base",
        "form a cycle: name the cycle",
        "cannot share one starting branch",
        "holds neither the change folder nor its archived folder",
        "checked out in another worktree",
        "outside `openspec/changes/`: name each file",
    ):
        assert condition in part


def test_resumed_run_keeps_its_edits_and_runs_that_change_first():
    part = _changes_part("Checks before the first stage")
    assert "current branch is `feat/<name>` of a named change" in part
    assert "does not stop the run, and that change runs first" in part


def test_order_puts_dependencies_first_and_keeps_the_typed_order():
    part = _changes_part("Run order")
    assert "after the changes it depends on" in part
    assert "Otherwise keep the order the user typed" in part


def test_branch_starts_from_the_base_or_the_containing_dependency():
    part = _changes_part("Where a branch starts")
    assert "no unmerged dependency starts from the base" in part
    assert "one unmerged dependency starts from `feat/<dependency>`" in part
    assert "the dependency branch that contains every other one" in part
    assert "git merge-base --is-ancestor" in part
    assert "Never stack a change on a change it does not depend on" in part


def test_order_is_confirmed_once_before_any_branch():
    part = _changes_part("The order question")
    assert "delta specs for the same capability" in part
    assert "one yes-or-no question" in part
    assert "create no branch until the user says yes" in part
    assert "When the user says no, change nothing and stop" in part
    assert "Do not ask about the order again" in part


def test_branch_is_created_or_reused_and_the_folder_restored():
    part = _changes_part("Preparing a branch")
    assert "git switch -c feat/<name> <starting point>" in part
    assert "reuse it" in part
    assert "say to rebase `feat/<name>`" in part
    assert "git restore --source=<starting branch> --worktree -- openspec/changes/<name>" in part


def test_folder_is_restored_only_when_missing_from_the_working_tree():
    part = _changes_part("Preparing a branch")
    assert "is in the working tree after the switch" in part
    assert "An untracked folder that is already there is left as it is" in part
    assert "is on the branch" not in part


def test_change_form_rules_name_the_exception_of_the_changes_form():
    rules = _change_part("Rules of the change form")
    assert "You commit only what \"Committing what a stage leaves uncommitted\" says, and the work-in-progress commit of a blocked change in \"The changes form\"" in rules
    assert "which also restores a change folder onto its branch and makes that work-in-progress commit" in rules


def test_each_change_runs_the_change_loop_with_its_own_fix_rounds():
    part = _changes_part("The loop over the changes")
    assert "Follow \"The change loop\" of the change form" in part
    assert "counted for each change separately" in part
    assert "The base in the stage table and in `git log` is the starting point" in part
    assert "does not by itself block the change" in part


def test_dependents_of_a_blocked_change_are_skipped_and_the_rest_run():
    part = _changes_part("The loop over the changes")
    assert "directly or through another, is blocked or skipped, mark it skipped" in part
    assert "go to the next" in part
    assert "blocks this change and does not end the run" in part


def test_blocked_change_is_committed_as_wip_without_other_change_folders():
    part = _changes_part("A blocked change")
    assert "files that are not archive's own are left uncommitted after its archive" in part
    assert "even while checks fail" in part
    assert "chore(<name>): wip, run stopped at <stage>" in part
    assert "apart from other changes' folders, both active and archived" in part
    assert "Its own change folder is one of them" in part
    assert "Stage each file by explicit path" in part
    assert "Never stage another change's folder" in part
    assert "`decisions.md`" in part
    assert "Never push the commit" in part


def test_three_stops_end_the_whole_run():
    part = _changes_part("Stops that end the whole run")
    bullets = [line for line in part.splitlines() if line.startswith("- ")]
    assert len(bullets) == 3
    assert "no CRITICAL, WARNING or SUGGESTION labels" in bullets[0]
    assert "Isolate the current change first" in bullets[0]
    assert "asks for a confirmation word" in bullets[1]
    assert "Isolate the current change first" in bullets[1]
    assert "reinstall with `Install-Toolkit.ps1`" in bullets[1]
    assert "The work-in-progress commit fails" in bullets[2]


def test_summary_has_every_field_per_change():
    part = _changes_part("The summary")
    assert "run `git switch <starting branch>`" in part
    for field in (
        "Its state: done, blocked (with the reason) or skipped",
        "Its branch and the starting point",
        "Its commits",
        "warnings and suggestions of its last verify",
        "Its fix rounds",
        "Its logged decisions",
        "order to open the PRs, dependencies first",
    ):
        assert field in part


def test_changes_form_pushes_nothing_and_opens_no_pr():
    assert "The changes form pushes nothing and opens no PR" in _section("The changes form")
    assert "The run pushes nothing and opens no PR" in _changes_part("The summary")
    for tool in _allowed_tools():
        assert "push" not in tool


# Rebase in the PR stage


@pytest.mark.parametrize("reason", ["a rebase conflict", "uncommitted changes that block its rebase", "a failed test run"])
def test_a_pr_stage_that_cannot_sync_the_branch_stops_without_a_fix_round(reason):
    line = next(line for line in _section("Stops").splitlines() if reason in line)

    assert line.startswith("- write-pr or update-pr stops on")
    assert "start no fix round" in line


def test_a_record_stays_current_through_a_copy_after_a_rebase():
    loop = _section("The loop")

    for rule in [
        "`origin/main`, or `origin/master` when there is no `main`",
        '`git log --format="%H|%ae|%at|%s" <base>..HEAD`',
        "`git range-diff <commit>~<n>..<commit> <copy>~<n>..<copy>`",
        "the output has `<n>` pairs and every one is `=`",
        "A copy takes the place of `<commit>` in the rule above. With no copy, the commit is not current.",
    ]:
        assert rule in loop
