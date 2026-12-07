from pathlib import Path

TOOLKIT = Path(__file__).resolve().parents[1]
COMMAND = TOOLKIT / "commands" / "jois-code" / "apply.md"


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

def test_front_matter_has_no_manual_only_flag():
    assert "disable-model-invocation" not in _frontmatter()


def test_description_says_who_starts_it():
    description = next(line for line in _frontmatter().splitlines() if line.startswith("description:"))
    assert "Start only when the user asks or from /jois-code:run" in description


def test_metadata_is_raised():
    assert 'version: "2.7.2"' in _frontmatter()


def test_git_push_is_still_absent():
    assert not any("git push" in tool for tool in _allowed_tools())
    assert "Never run `git push`, on any branch" in _text()


def test_decisions_file_is_writable_and_listed():
    assert "Write(**/slices/*/decisions.md)" in _allowed_tools()
    assert "`decisions.md`" in _section("Files this command writes")


# Run mode

def test_modes_section_names_both_mode_words():
    modes = _section("Modes")
    assert "`run`" in modes and "`fix`" in modes
    assert "Never read it from a file" in modes


def test_run_mode_keeps_earlier_edits_and_logs_the_choice():
    step = _text().split("\n5. **Find the groups.**", 1)[1].split("\n6. **", 1)[0]
    run_branch = step.split("**Run mode:**", 1)[1].split("\n     - On keep", 1)[0]
    assert "do not ask" in run_branch
    assert "decisions.md" in run_branch
    assert "the changed files" in run_branch and "the group" in run_branch
    assert "Every other stop of this step stays" in run_branch


def test_manual_path_still_asks_about_earlier_edits():
    step = _text().split("\n5. **Find the groups.**", 1)[1].split("\n6. **", 1)[0]
    manual = step.split("**Manual path:**", 1)[1].split("\n     - **Run mode:**", 1)[0]
    assert "AskUserQuestion" in manual
    assert "keep the edits as the starting point" in manual


def test_run_mode_changes_only_that_question():
    assert "It changes one question only" in _section("Modes")
    assert "Every other question and every stop stays" in _section("Modes")


# Fix mode

def test_fix_mode_refuses_when_validation_is_missing():
    fix = _section("Fix mode")
    assert "When it is missing, dispatch nothing" in fix
    assert "/jois-code:validate" in fix


def test_fix_mode_refuses_when_validation_is_out_of_date():
    fix = _section("Fix mode")
    assert "`Tested commit:`" in fix and "git rev-parse HEAD" in fix
    assert "out of date" in fix


def test_fix_mode_says_nothing_to_fix_without_a_not_met_claim():
    fix = _section("Fix mode")
    assert '"nothing to fix"' in fix
    assert "`not met`" in fix


def test_fix_mode_dispatches_one_group_with_claim_task_and_evidence():
    fix = _section("Fix mode")
    assert "Dispatch one fix group" in fix
    assert "`task-applier`" in fix
    for part in ("claim ID", "source task", "evidence"):
        assert part in fix


def test_fix_mode_reviews_tests_once_and_commits_with_fix_message():
    fix = _section("Fix mode")
    assert "Review once" in fix and "test task once" in fix
    assert "`fix(<scope>): <subject>`" in fix
    assert "step 10's conditions" in fix


def test_fix_mode_never_edits_a_task_line():
    fix = _section("Fix mode")
    assert "never ticks, unticks or edits a task line" in fix
    assert "never stage `tasks.md`" in fix


def test_fix_mode_commits_before_it_reviews_so_review_md_names_the_fix_commit():
    fix = _section("Fix mode")
    assert fix.index("**Commit the fix**") < fix.index("**Review once**") < fix.index("test task once")
    assert "on the new commit" in fix
    assert "records the fix commit as its `Reviewed commit:`" in fix


def test_fix_mode_skips_the_stop_of_step_2_for_a_fully_ticked_slice():
    fix = _section("Fix mode")
    assert "fix mode skips the stop of step 2 that fires when every task is ticked" in fix
