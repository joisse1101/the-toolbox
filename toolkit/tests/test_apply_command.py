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
    assert 'version: "2.13.0"' in _frontmatter()


def test_allowed_tools_can_judge_a_current_commit():
    assert {"Bash(git rev-parse:*)", "Bash(git merge-base:*)", "Bash(git diff:*)"} <= set(_allowed_tools())


def test_git_push_is_still_absent():
    assert not any("git push" in tool for tool in _allowed_tools())
    assert "Never run `git push`, on any branch" in _text()


def test_allowed_tools_hold_git_switch_create():
    assert "Bash(git switch -c:*)" in _allowed_tools()


def _commit_step():
    return _text().split("\n10. **Commit the group.**", 1)[1].split("\n10a. ", 1)[0]


def test_the_move_between_the_two_folders_of_the_slice_is_its_own_and_is_never_staged():
    step = _commit_step()
    assert "is both `<backlog>/slices/<slice>/` and `<backlog>/slices/archived/<slice>/`" in step
    assert "these changes are the slice's own, not unrelated work. Never stage the move." in step
    assert "Ignore the slice's folder, in both places, in the checks below" in step
    assert "so the move a restore made stays unstaged" in _section("Fix mode")


def test_protected_branch_creates_a_feature_branch_instead_of_stopping():
    step = _commit_step()
    assert "git switch -c feat/<slice>" in step
    assert "Print the branch name when you create it" in step
    assert "Never commit on `main` or `master`" in step
    assert "stop and say the branch is protected" not in step


def test_commit_step_points_at_the_rule_sections_not_apply_flows():
    text = _text()
    assert "Apply flows" not in text
    assert '"Commit without asking" and "Branch" sections' in _commit_step()


def test_doubtful_cases_still_stop_with_nothing_committed():
    step = _commit_step()
    assert "**A stop with nothing committed**" in step
    assert "Commit nothing and stage nothing." in step
    assert "Name no confirmation word and do not ask for one." in step
    assert "stop and name the file" in step
    assert "stop and name it" in step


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
    assert "When it is missing and no entry is open, dispatch nothing" in fix
    assert "/jois-code:validate" in fix


def test_fix_mode_refuses_when_validation_is_out_of_date():
    fix = _section("Fix mode")
    assert "`Tested commit:`" in fix and "Current commit section" in fix
    assert "git rev-parse HEAD" in _section("Current commit")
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


# Fix mode: review-comments.md input

def test_fix_mode_reads_both_inputs():
    fix = _section("Fix mode")
    assert "**Read the two inputs.**" in fix
    assert "`not met` claims of a current `validation.md`" in fix
    assert "open bug and quality entries of `review-comments.md`" in fix


def test_fix_mode_takes_open_bug_and_quality_entries_whoever_wrote_them():
    fix = _section("Fix mode")
    assert "class is `bug` or `quality` and whose status is `open`" in fix
    assert "whoever wrote the comment, whatever the state of `validation.md`" in fix


def test_fix_mode_goes_on_with_entries_when_validation_is_stale_or_missing():
    fix = _section("Fix mode")
    assert "When it is missing and an entry is open, take no claims and go on with the entries" in fix
    assert "When it is not current and an entry is open" in fix
    assert "leave its claims out and go on with the entries" in fix


def test_fix_mode_stops_on_stale_validation_only_when_no_entry_is_open():
    fix = _section("Fix mode")
    assert "When it is not current and no entry is open, dispatch nothing" in fix


def test_fix_mode_has_nothing_to_fix_without_claim_or_entry():
    fix = _section("Fix mode")
    assert 'When there is no claim and no open entry, dispatch nothing, say "nothing to fix"' in fix


def test_fix_mode_ignores_story_change_and_new_scope_with_a_line():
    fix = _section("Fix mode")
    assert "`story change` or `new scope`" in fix
    assert "dispatch nothing for them and say in one line that they are ignored" in fix


def test_fix_mode_brief_carries_comment_evidence_and_location():
    fix = _section("Fix mode")
    brief = fix.split("3. **Dispatch one fix group**", 1)[1].split("\n4. ", 1)[0]
    for part in ("comment id", "its comment", "its evidence", "its location"):
        assert part in brief
    assert "must not edit `tasks.md` or `review-comments.md`" in brief


def test_fix_mode_marks_entries_fixed_after_the_commit_with_edit():
    fix = _section("Fix mode")
    commit = fix.split("5. **Commit the fix**", 1)[1].split("\n6. ", 1)[0]
    assert commit.index("Use one message") < commit.index("set each entry the fix covered to `fixed` with `Edit`")
    assert "never stage `tasks.md`, `review-comments.md` or anything else under the slice folder" in commit


def test_review_comments_file_is_listed_and_editable():
    tools = _allowed_tools()
    assert "Edit" in tools and "Edit(**/slices/*/review-comments.md)" not in tools
    assert "`review-comments.md`" in _section("Files this command writes")


# Design copies

def test_apply_adds_each_copy_path_beside_the_unchanged_design_line():
    step = _text().split("\n7. **Dispatch the group.**", 1)[1].split("\n8. **", 1)[0]
    assert "Read the `copies:` section of the same output with the `canvases:` section" in step
    assert "`<stem> -> <absolute path>` or `<stem> -> no copy`" in step
    assert "add that path beside the unchanged `Design` line in the brief" in step
    assert "An artboard with `no copy` keeps its link only" in step


def test_apply_names_both_kinds_of_packed_screen_and_no_figcraft_path():
    step = _text().split("\n7. **Dispatch the group.**", 1)[1].split("\n8. **", 1)[0]
    assert "`designs/<canvas>/<stem>.html` (from FigCraft, with its picture and structure beside it)" in step
    assert "`<stem>.dc.html` (from a canvas export)" in step
    assert "never put the file path in the brief" in step
