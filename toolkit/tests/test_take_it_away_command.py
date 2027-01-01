import re
from pathlib import Path

import check_toolkit

TOOLKIT = Path(__file__).resolve().parents[1]
COMMAND = TOOLKIT / "commands" / "jois-code" / "take-it-away.md"

ALLOWED_TOOLS = [
    "Skill",
    "Read",
    "Glob",
    "Grep",
    "Write(**/openspec/changes/**)",
    "Edit(**/openspec/changes/**)",
    "Bash(openspec new change:*)",
    "Bash(openspec status:*)",
    "Bash(openspec instructions:*)",
    "Bash(openspec validate:*)",
    "Bash(openspec list:*)",
    "Bash(git status:*)",
    "Bash(git branch --show-current:*)",
    "Bash(git branch --list:*)",
    "Bash(git worktree list:*)",
    "AskUserQuestion",
]


def _text():
    return COMMAND.read_text(encoding="utf-8").replace("\r\n", "\n")


def _frontmatter():
    return _text().split("---", 2)[1]


def _section(title):
    return _text().split(f"\n## {title}\n", 1)[1].split("\n## ", 1)[0]


def test_only_the_user_starts_the_command():
    assert "disable-model-invocation: true" in _frontmatter()
    assert "commands/jois-code/take-it-away.md" not in check_toolkit.MODEL_STARTABLE_COMMANDS


def test_allowed_tools_are_exactly_the_listed_ones():
    line = next(line for line in _frontmatter().splitlines() if line.startswith("allowed-tools:"))
    assert [tool.strip() for tool in line.split(":", 1)[1].split(", ")] == ALLOWED_TOOLS


def test_no_tool_commits_or_pushes():
    assert not re.search(r"git (commit|push|add)", _frontmatter())
    assert "Never edit the project's code, commit, push or open a PR" in _section("Rules")


def test_metadata_is_present():
    assert re.search(r'version: "\d+\.\d+\.\d+"', _frontmatter())
    assert "last_updated:" in _frontmatter()


def test_nothing_is_written_without_a_plan():
    part = _section("The plan")
    assert "say to agree a plan first, write nothing and stop" in part


def test_the_word_slices_hands_over_to_the_queue_and_writes_nothing():
    part = _section("The word `slices`")
    assert "Write nothing" in part
    assert "Start `jois-code:run-slices` with the Skill tool" in part
    assert "the rest of the text as its argument" in part
    assert _text().index("## The word `slices`") < _text().index("## The plan")


def test_the_word_changes_hands_over_to_the_queue_and_writes_nothing():
    part = _section("The word `changes`")
    assert "Write nothing" in part
    assert "Start `jois-code:run-changes` with the Skill tool" in part
    assert "the rest of the text as its argument, which may be empty or `status`" in part
    assert "`Install-Toolkit.ps1 -Command jois-code`" in part
    assert _text().index("## The word `changes`") < _text().index("## The plan")


def test_existing_plans_are_handed_over_without_a_new_proposal():
    part = _section("Plans that already exist")
    assert "write no proposal and run no section below" in part
    assert "Show the list" in part
    assert "`jois-code:run-changes` with the argument `<name> ...`" in part
    assert "`jois-code:run-slices` with the argument `<backlog>/<slice> ...`" in part
    assert part.index("/jois-code:take-it-away changes <name> ...") < part.index("Start `jois-code:run-slices`")
    assert "lacks an artifact" in part and "goes the normal way" in part
    assert _text().index("## Plans that already exist") < _text().index("## Project checks")


def test_both_kinds_of_plan_are_asked_about_before_anything_starts():
    part = _section("Plans that already exist")
    assert "both kinds, or an existing plan and new work, ask which to build" in part
    assert "start nothing before the answer" in part


def test_project_checks_run_before_any_write():
    part = _section("Project checks")
    assert "before you write anything" in part
    for needed in ('"root": null', "openspec-<stage>-change", "opsx:<stage>", "`jois-code:run`", "`jois-code:run-changes`",
                   "`jois-story-plan`", "`Install-Toolkit.ps1 -Skill jois-story-plan`"):
        assert needed in part


def test_an_unrelated_edit_is_named_and_does_not_stop():
    part = _section("Project checks")
    assert "outside `openspec/changes/`" in part and "does not stop you" in part
    assert "the build does not contain it" in part
    assert "Not part of the build:" in _section("The check message")


def test_check_message_asks_only_when_a_decision_is_open():
    part = _section("The check message")
    assert "every open decision" in part
    assert "When no decision is open, show the message and go on without waiting" in part
    assert "write nothing until the user answers" in part
    assert "Print it also when nothing is open" in part
    assert "No `openspec new change` call and no file write may come before it" in part
    assert "Changes, in run order:" in part


def test_taken_name_is_an_open_decision():
    part = _section("The check message")
    assert "git branch --list feat/<name>" in part
    assert "continue that change or use another name" in part


def test_no_question_after_the_check_message():
    assert "After it, ask nothing about the content of a change" in _section("Rules")
    assert "pick a default for every further choice and log it" in _section("Writing the proposals")
    assert "- take-it-away: <question> | <options> | <choice> | <reason>" in _section("Decision log")


def test_every_proposal_is_written_before_other_artifacts():
    part = _section("Writing the proposals")
    assert "Write the `proposal.md` of every change before any other artifact" in part
    assert "Never rewrite an artifact that exists" in part
    assert "Check that the check message is already in your reply as text" in part
    assert "as its own call" in _section("Rules")
    assert "`Depends on:`" in part


def test_artifacts_come_from_the_openspec_tool():
    assert "Do not start the propose skill or `/opsx:propose`" in _section("Rules")
    assert "openspec instructions <artifact>" in _section("Writing the other artifacts")


def test_no_artifact_is_left_out_for_archive_to_ask_about():
    part = _section("Writing the other artifacts")
    assert "the optional `design.md` too" in part
    assert "Skip an artifact only when `status` reports it `skipped`." in part


def test_dependencies_are_ones_the_run_accepts():
    part = _section("Dependencies")
    assert "change the same capability" in part
    assert "depend on one another in a chain" in part


def test_failing_change_and_its_dependents_are_left_out():
    part = _section("Checking the changes")
    assert "openspec validate <name> --strict" in part
    assert "at most twice" in part
    assert "every change that depends on it" in part
    assert "When no change is left, start no run" in part


def test_the_changes_run_is_started_after_the_resume_line():
    part = _section("Handing over")
    resume = part.index("/jois-code:take-it-away changes <names>")
    start = part.index("Start `jois-code:run-changes` with the Skill tool")
    assert resume < start
    assert "with the argument `<names>`, in run order" in part
    assert "also when there is only one change" in part
    assert "name the changes left out again" in part
    assert "--approved" not in _text()
