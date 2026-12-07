import re
from pathlib import Path

import check_toolkit

TOOLKIT = Path(__file__).resolve().parents[1]
COMMAND = TOOLKIT / "commands" / "jois-code" / "run.md"

ALLOWED_TOOLS = [
    "Skill",
    "Read",
    "Glob",
    "Write(**/slices/*/decisions.md)",
    "Edit(**/slices/*/decisions.md)",
    "Bash(git status:*)",
    "Bash(git rev-parse:*)",
    "Bash(git branch --show-current:*)",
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

def test_front_matter_keeps_the_manual_only_flag():
    assert "disable-model-invocation: true" in _frontmatter()


def test_run_is_not_on_the_model_startable_list():
    assert "commands/jois-code/run.md" not in check_toolkit.MODEL_STARTABLE_COMMANDS


def test_allowed_tools_are_exactly_the_listed_ones():
    assert _allowed_tools() == ALLOWED_TOOLS


def test_metadata_is_present():
    assert re.search(r'version: "\d+\.\d+\.\d+"', _frontmatter())
    assert "last_updated:" in _frontmatter()


def test_no_commit_or_push_tool():
    for tool in _allowed_tools():
        assert "git commit" not in tool and "git push" not in tool
    assert "Never run `git push`, open a PR or merge one" in _text()


def test_check_toolkit_passes():
    assert check_toolkit.check_toolkit(TOOLKIT) == []


# Slice finding

def test_slice_forms_follow_apply_and_ask_when_unclear():
    finding = _section("Finding the slice")
    assert "same forms as `/jois-code:apply`" in finding
    assert "AskUserQuestion" in finding and "Never guess" in finding
    assert "run no stage until the user answers" in finding
    assert "`.trees/`" in finding and "`sample/`" in finding


def test_reduced_slice_runs_no_stage():
    before = _section("Before the first stage")
    assert "holds `ARCHIVED.md` and no `tasks.md`" in before
    assert "run no stage and stop" in before


# Stage choice

def test_each_stage_is_picked_from_the_folder():
    loop = _section("The loop")
    assert "Reread the folder" in loop
    assert "Which command is next" in loop
    assert "A task in `tasks.md` is not ticked" in loop
    assert "| apply |" in loop and "| validate |" in loop and "| archive |" in loop and "| write-pr |" in loop
    assert "`Validated: no`" in loop and "`Tested commit:`" in loop
    assert "`Validated: yes` at the current commit" in loop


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

def test_artifact_tool_is_checked_only_for_design_lines():
    before = _section("Before the first stage")
    assert "has a `Design:` line" in before
    assert "`Artifact` tool" in before
    assert "interactive session" in before
    assert "needs no such tool" in before


# Fix rounds

def test_fix_rounds_are_capped_at_two():
    fixing = _section("Fixing failed claims")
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


def test_final_stop_names_cleanup_and_reinstall():
    stops = _section("Stops")
    assert "archive cleanup" in stops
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
    assert stages == ["apply", "write-pr", "validate", "archive"]
    assert "records the same tested commit as `validation.md`" in rows[3]
    assert "Archive's own commit moves `HEAD`" in loop


def test_could_not_test_stops_before_any_fix_round():
    fixing = _section("Fixing failed claims")
    assert "holds both `not met` and `could not test` claims, stop on the `could not test` claim" in fixing
    assert "start no fix round" in fixing


def test_files_section_says_cleanup_removes_decisions_md():
    body = _section("Files this command writes")
    assert "cleanup mode removes `decisions.md`" in body
    assert "after the PR merges" in body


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
