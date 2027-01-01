import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

TOOLKIT = Path(__file__).resolve().parents[1]
AGENT = TOOLKIT / "agents" / "task-applier.md"
APPLY_COMMAND = TOOLKIT / "commands" / "jois-code" / "apply.md"

BLOCKED_COMMANDS = [
    "rm -rf x",
    "rm -fr x",
    "rm -Rf x",
    "rm -r -f x",
    "rm -f -r x",
    "rm --recursive --force x",
    "rm --recursive -f x",
    "rm -r --force x",
    "ls x; rm -r -f x",
    'rm -rf "a b"',
    'rm "a b" -rf',
    "git commit -m x",
]
ALLOWED_COMMANDS = [
    "git status",
    "rm x",
    "rm -r x",
    "rm --recursive x",
    "rm -f x",
    "ls -rf",
    "echo rm; ls -f -r",
]


def _frontmatter(path):
    text = path.read_text(encoding="utf-8")
    return text.split("---", 2)[1]


def _bash_hook_command():
    return next(
        line.strip()
        for line in _frontmatter(AGENT).splitlines()
        if line.strip().startswith("powershell")
    )


def _hook_exit_code(command):
    tool_call = json.dumps({"tool_name": "Bash", "tool_input": {"command": command}})
    result = subprocess.run(
        _bash_hook_command(), input=tool_call, shell=True, capture_output=True, text=True, timeout=60
    )
    return result.returncode


REFUSED_TASKS_PATHS = [
    "C:/repo/openspec/changes/x/tasks.md",
    "C:\\repo\\openspec\\changes\\x\\tasks.md",
    "C:/data/accounts/slices/sign-in/tasks.md",
    "C:\\data\\accounts\\slices\\sign-in\\tasks.md",
]
ALLOWED_EDIT_PATHS = [
    "C:/repo/src/tasks.md",
    "C:\\repo\\src\\app.js",
    "C:/data/accounts/slices/sign-in/UC-sign-in.md",
    "C:/repo/openspec/changes/x/design.md",
]


def _edit_hook_command():
    return [
        line.strip()
        for line in _frontmatter(AGENT).splitlines()
        if line.strip().startswith("powershell")
    ][1]


def _edit_hook_result(tool_name, file_path):
    tool_call = json.dumps({"tool_name": tool_name, "tool_input": {"file_path": file_path}})
    return subprocess.run(
        _edit_hook_command(), input=tool_call, shell=True, capture_output=True, text=True, timeout=60
    )


needs_powershell = pytest.mark.skipif(
    sys.platform != "win32" or shutil.which("powershell") is None,
    reason="the hook is a PowerShell command",
)


def test_agent_hook_blocks_rm_rf():
    assert "task-applier never runs rm -rf" in _frontmatter(AGENT)


@needs_powershell
@pytest.mark.parametrize("command", BLOCKED_COMMANDS)
def test_agent_hook_exits_2_for_a_blocked_command(command):
    assert _hook_exit_code(command) == 2


@needs_powershell
@pytest.mark.parametrize("command", ALLOWED_COMMANDS)
def test_agent_hook_lets_other_commands_through(command):
    assert _hook_exit_code(command) == 0


@needs_powershell
@pytest.mark.parametrize("tool_name", ["Edit", "Write"])
@pytest.mark.parametrize("file_path", REFUSED_TASKS_PATHS)
def test_edit_hook_refuses_a_change_or_slice_tasks_file(tool_name, file_path):
    result = _edit_hook_result(tool_name, file_path)
    assert result.returncode == 2
    assert "put the result: clause in your report" in result.stderr


@needs_powershell
@pytest.mark.parametrize("file_path", ALLOWED_EDIT_PATHS)
def test_edit_hook_lets_other_files_through(file_path):
    assert _edit_hook_result("Edit", file_path).returncode == 0


TEST_RUNNER = TOOLKIT / "agents" / "test-runner.md"
OLD_AGENT_FILES = ["opsx-task-applier.md", "opsx-test-runner.md"]


def test_agent_description_names_both_apply_workflows():
    description = _frontmatter(AGENT)
    assert "of an OpenSpec change or of a slice" in description
    assert "/jois-code:apply" in description and "/opsx:apply" in description


def test_agent_follows_the_brief_for_what_a_task_satisfies():
    text = AGENT.read_text(encoding="utf-8")
    assert "Follow the brief for both" in text


@pytest.mark.parametrize("agent", [AGENT, TEST_RUNNER])
def test_agents_carry_no_slice_vocabulary_or_old_name(agent):
    text = agent.read_text(encoding="utf-8")
    for token in ["opsx-", "UC-", "AC-", "`Satisfies:`", "`Verify:`"]:
        assert token not in text, f"{agent.name} still says {token}"


def test_old_agent_files_are_gone():
    for name in OLD_AGENT_FILES:
        assert not (TOOLKIT / "agents" / name).exists()


def _finding_section(path):
    return path.read_text(encoding="utf-8").split("## Finding the slice", 1)[1].split("\n## ", 1)[0]


def test_apply_command_takes_a_slice_in_any_form_and_asks_when_unsure():
    text = APPLY_COMMAND.read_text(encoding="utf-8")
    finding = _finding_section(APPLY_COMMAND)
    for form in ("`slice <backlog>/<slice>`", "`<backlog>/<slice>`", "`<backlog> <slice>`",
                 "a slice name alone", "a backlog name alone", "no argument"):
        assert form in finding
    assert "Never guess" in finding
    assert "Slices this command lists: at least one unticked task (`- [ ]`)." in finding
    assert "/jois-code:apply slice <backlog>/<slice>" in text
    assert "ask for `slice <backlog>/<slice>` and do nothing else" not in text
    assert "openspec" not in text.lower()
    assert "Never suggest `/opsx:archive`" in text
    allowed = next(line for line in _frontmatter(APPLY_COMMAND).splitlines() if line.startswith("allowed-tools:"))
    assert "AskUserQuestion" in [tool.strip() for tool in allowed.split(":", 1)[1].split(", ")]
    assert "Bash(node *jois-story-plan*read-diagrams.mjs*)" in allowed
    assert "Bash(node *)" not in allowed and "Bash(node:*)" not in allowed


def test_apply_and_archive_share_the_finding_section_except_the_list_filter_line_and_the_glob_key():
    # Archive finds a slice by source.json, so a slice reduced to its record is still found; apply keys on tasks.md.
    def without_filter(path):
        lines = _finding_section(path).splitlines()
        filters = [line for line in lines if line.startswith("Slices this command lists:")]
        assert len(filters) == 1
        # The closing-line rule differs by design: apply prints the next stage's line once, archive prints none.
        globs = ("| backlog and slice |", "| one word |", "| none |", "The key is `source.json`", "Once the slice is settled, announce")
        return [line for line in lines if line and not line.startswith(("Slices this command lists:",) + globs)]

    archive = TOOLKIT / "commands" / "jois-code" / "archive.md"
    assert without_filter(APPLY_COMMAND) == without_filter(archive)
    for path in (APPLY_COMMAND, archive):
        assert "/jois-code:" not in _finding_section(path)


def test_agent_hook_keeps_the_git_and_gh_block():
    frontmatter = _frontmatter(AGENT)
    assert "never commits, pushes or calls GitHub" in frontmatter


def test_agent_report_carries_failures_part_and_evidence_rule():
    text = AGENT.read_text(encoding="utf-8")
    assert "**Failures**" in text
    assert "not caused by this group" in text
    assert "the same failure on `main`" in text
    assert "a fix brief names the failure as the task" in text.lower()


def test_apply_command_allows_monitor():
    allowed = next(
        line for line in _frontmatter(APPLY_COMMAND).splitlines() if line.startswith("allowed-tools:")
    )
    assert "Monitor" in [tool.strip() for tool in allowed.split(":", 1)[1].split(",")]


def test_apply_command_names_the_fix_loop_limits():
    text = APPLY_COMMAND.read_text(encoding="utf-8")
    assert "A second round ends with a failure still unexplained" in text
    assert "The report ends in `blocked: <question>`" in text
    assert "the same command and the same output line" in text
    assert "Never take the next group while a failure of the current group is unexplained" in text


def test_apply_command_records_the_review_for_archive_in_the_slice_form():
    text = APPLY_COMMAND.read_text(encoding="utf-8")
    assert "**Record the review.**" in text
    for field in ("`Review:`", "`Date:`", "`Reviewed commit:`", "`Fix rounds:`", "`## Known, not fixed`"):
        assert field in text
    allowed = next(line for line in _frontmatter(APPLY_COMMAND).splitlines() if line.startswith("allowed-tools:"))
    tools = [tool.strip() for tool in allowed.split(":", 1)[1].split(", ")]
    assert "Write(**/slices/*/review.md)" in tools
    assert "Write" not in tools


def test_apply_command_stages_a_tracked_tasks_md_and_never_review_md():
    text = APPLY_COMMAND.read_text(encoding="utf-8")
    allowed = next(line for line in _frontmatter(APPLY_COMMAND).splitlines() if line.startswith("allowed-tools:"))
    assert "Bash(git ls-files:*)" in [tool.strip() for tool in allowed.split(":", 1)[1].split(", ")]
    step = step_ten(text)
    assert "Run `git ls-files <the slice's tasks.md>`" in step
    assert "stage it by explicit path with each group's commit" in step
    assert "Never stage `review.md`" in step
    assert "`review.md` is a working file" in text
    assert "copies it into `ARCHIVED.md` and then removes it" in text
    assert "never reads it back except to replace it" in text
    assert "untracked slice folder" not in text
    assert "The slice folder is not tracked by git here" not in text
    assert "It is not tracked by git here" not in text


def test_apply_command_has_no_deferral_or_held_back_rule():
    text = APPLY_COMMAND.read_text(encoding="utf-8")
    for gone in ("deferrable", "held-back", "held back", "One rerun", "nothing is deferred"):
        assert gone not in text


def step_ten(text):
    return text.split("10. **Commit the group.**")[1].split("11. **Take the next group.**")[0]


def test_apply_command_commits_a_finished_group_without_a_test_run():
    step = step_ten(APPLY_COMMAND.read_text(encoding="utf-8"))
    assert "Do this when all of the group's tasks are done." in step
    assert "Run no test here." in step
    assert "Dispatch `test-runner`" not in step


def test_apply_command_runs_the_test_task_itself_with_the_runner():
    text = APPLY_COMMAND.read_text(encoding="utf-8")
    assert "**The test task.**" in text
    assert "Do not send it to `task-applier`" in text
    assert "The tests passed only when every reported command shows exit code 0" in text
    assert "dispatch `test-runner` again" in text


def test_apply_command_stops_before_the_last_group_without_the_runner():
    text = APPLY_COMMAND.read_text(encoding="utf-8")
    assert "Before the dispatch of the last group, say it again and stop" in text



def test_no_toolkit_file_allows_rm():
    for path in TOOLKIT.rglob("*.md"):
        if ".venv" in path.parts:
            continue
        assert "Bash(rm" not in path.read_text(encoding="utf-8"), path


def test_apply_command_does_not_say_the_change_folder_is_committed_at_archive():
    text = APPLY_COMMAND.read_text(encoding="utf-8")
    assert "committed at archive" not in text
    assert "so the ticks stay local" not in text


def _design_section():
    return AGENT.read_text(encoding="utf-8").split("\n## Design\n", 1)[1].split("\n## ", 1)[0]


def test_agent_reads_a_named_copy_before_any_link_and_opens_a_link_only_without_one():
    section = _design_section()
    assert "read each copy the brief names with `Read`, before any link" in section
    assert "Open a link only for an artboard the brief gives no copy" in section
    assert "say for each whether it came from a copy or a link" in section
    assert "Stop with `blocked:` when a copy cannot be read" in section


def test_agent_copy_rule_is_narrowed_to_artboard_files():
    section = _design_section()
    assert "Never place an artboard file, or a screenshot of one, in the repo outside the slice's `designs/` folder" in section
    assert "Adapting an artboard's markup into the project's own components is allowed" in section
    assert "Never copy an artboard, its markup" not in section


def test_agent_reads_the_record_of_a_packed_screen_and_its_source():
    section = _design_section()
    assert "`designs/<canvas>/<stem>.dc.html`" in section
    assert "`pack.json`" in section and "Read the record first" in section
    assert "from the screen's source" in section and "`renderVals()`" in section
    assert "Never take a part the record names as missing for the design" in section
    assert "did not see the screen drawn" in section
    assert "An older copy is `designs/<stem>.html` or `<stem>.dc.html` with no `pack.json`" in section


def test_agent_uses_the_picture_and_structure_of_a_figcraft_screen_and_still_reads_an_export():
    section = _design_section()
    assert "`<stem>.html` with `<stem>.png` and `<stem>.json` beside it" in section
    assert "Open the picture `<stem>.png` with `Read` for the look" in section
    assert "exact texts, sizes, variables and components from the structure `<stem>.json`" in section
    assert "not code to copy, because its positions are fixed" in section
    assert "A screen from a canvas export is `designs/<canvas>/<stem>.dc.html`" in section
