import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

import check_toolkit

TOOLKIT = Path(__file__).resolve().parents[1]
COMMAND = TOOLKIT / "commands" / "jois-code" / "triage.md"
WRITE_PR = TOOLKIT / "commands" / "jois-git" / "write-pr.md"
FIXTURES = TOOLKIT / "tests" / "fixtures" / "review-comments"

MERGE_HOOK = re.compile(r"-match '([^']+)'")

ALLOWED_TOOLS = [
    "Skill",
    "Read",
    "Glob",
    "Grep",
    "Bash(node *jois-story-plan*remove-working-files.mjs*)",
    "Bash(node *jois-story-plan*move-archived-slices.mjs*)",
    "Write(**/slices/*/review-comments.md)",
    "Edit(**/slices/*/review-comments.md)",
    "Write(.scratch/**)",
    "AskUserQuestion",
    "Bash(git branch --show-current:*)",
    "Bash(git remote get-url:*)",
    "Bash(git merge-base:*)",
    "Bash(gh api:*)",
    "Bash(gh pr view:*)",
    "Bash(gh pr list:*)",
    "Bash(gh auth status:*)",
    "Bash(glab api:*)",
    "Bash(glab mr view:*)",
    "Bash(glab mr list:*)",
    "Bash(glab auth status:*)",
]

STATUSES = ["open", "fixed", "proposed", "replied"]


def _text():
    return COMMAND.read_text(encoding="utf-8").replace("\r\n", "\n")


def _frontmatter():
    return _text().split("---\n", 2)[1]


def _allowed_tools():
    line = next(line for line in _frontmatter().splitlines() if line.startswith("allowed-tools:"))
    return [tool.strip() for tool in line.split(":", 1)[1].split(", ")]


def _section(title):
    return _text().split(f"\n## {title}\n", 1)[1].split("\n## ", 1)[0]


def _hook(path):
    return MERGE_HOOK.search(path.read_text(encoding="utf-8")).group(1)


def _hook_script():
    text = _frontmatter()
    command = text.split("command: >-\n", 1)[1].split("\nmetadata:", 1)[0].strip()
    prefix = 'powershell -NoProfile -Command "'
    assert command.startswith(prefix) and command.endswith('"')
    return command[len(prefix):-1]


def _run_hook(command):
    payload = json.dumps({"tool_name": "Bash", "tool_input": {"command": command, "description": "Read merge request discussions"}})
    return subprocess.run(["powershell", "-NoProfile", "-Command", _hook_script()],
                          input=payload, capture_output=True, text=True, timeout=60)


needs_powershell = pytest.mark.skipif(shutil.which("powershell") is None, reason="powershell is not on PATH")

BLOCKED_CALLS = [
    "gh pr merge 5 -s",
    "glab mr merge 5 --squash",
    "glab mr accept 5",
    "gh pr merge 5 --auto",
    "gh api -X PUT repos/o/r/pulls/5/merge",
    "glab api -X PUT projects/1/merge_requests/5/merge",
    "gh api graphql -f query='mutation{resolveReviewThread(input:{threadId:1}){thread{id}}}'",
    "glab api -X PUT projects/1/merge_requests/5/discussions/abc?resolved=true",
    "gh api -X DELETE repos/o/r/pulls/comments/1001",
    "gh api --method PATCH repos/o/r/pulls/comments/1001",
    "glab api --method PUT projects/1/merge_requests/5/notes/4001",
]


def _fixture(name):
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


# Mock host answers: the fields the command text names must exist in them

def test_fixtures_use_only_placeholder_authors():
    logins = {c["user"]["login"] for c in _fixture("github-review-comments.json") + _fixture("github-issue-comments.json")}
    logins |= {r["user"]["login"] for r in _fixture("github-reviews.json")}
    logins.add(_fixture("github-user.json")["login"])
    logins.add(_fixture("gitlab-user.json")["username"])
    logins |= {n["author"]["username"] for d in _fixture("gitlab-discussions.json") for n in d["notes"]}
    assert logins <= {"alice", "bob", "mock-coverage-bot"}


def test_calls_name_the_fields_the_command_reads():
    calls = _section("Reading the comments")
    review = _fixture("github-review-comments.json")[0]
    issue = _fixture("github-issue-comments.json")[0]
    for field in ("id", "user", "body", "path", "line"):
        assert field in review
    for field in ("id", "user", "body"):
        assert field in issue
    for text in ("`user.login`", "`body`", "`path`", "`line`", "`id`", "`user.type`"):
        assert text in calls
    note = _fixture("gitlab-discussions.json")[0]["notes"][0]
    for field in ("author", "resolved", "body", "position"):
        assert field in note
    for text in ("`author.username`", "`resolved`", "`position.new_path`", "`position.new_line`"):
        assert text in calls
    assert "login" in _fixture("github-user.json")


# Front matter

def test_front_matter_keeps_the_manual_only_flag_and_metadata():
    assert "disable-model-invocation: true" in _frontmatter()
    assert re.search(r'version: "\d+\.\d+\.\d+"', _frontmatter())
    assert "last_updated:" in _frontmatter()


def test_front_matter_triage_is_not_on_the_model_startable_list():
    assert "commands/jois-code/triage.md" not in check_toolkit.MODEL_STARTABLE_COMMANDS


def test_front_matter_allowed_tools_are_exactly_the_listed_ones():
    assert _allowed_tools() == ALLOWED_TOOLS


def test_front_matter_has_no_commit_push_or_merge_tool():
    for tool in _allowed_tools():
        assert not tool.startswith(("Bash(git comm", "Bash(git pu", "Bash(git reb", "Bash(git add"))


def test_front_matter_check_toolkit_passes():
    assert check_toolkit.check_toolkit(TOOLKIT) == []


# Hook

def test_hook_keeps_the_merge_alternatives_of_write_pr():
    # triage reads GitLab's merge_requests API, so its api alternative is narrower and blocks more
    for alternative in (r"pr\s+(merge|.*--auto)", r"mr\s+(merge|accept|.*--(auto-merge|when-pipeline-succeeds))"):
        assert alternative in _hook(WRITE_PR) and alternative in _hook(COMMAND)
    assert "merge(?!_requests)" in _hook(COMMAND)
    assert "triage never merges, resolves a thread or deletes" in _frontmatter()


def test_hook_reads_the_command_of_the_json_not_the_whole_payload():
    script = _hook_script()
    assert "ConvertFrom-Json" in script and ".tool_input.command" in script


@needs_powershell
@pytest.mark.parametrize("command", BLOCKED_CALLS)
def test_hook_blocks_each_forbidden_call_with_exit_2(command):
    result = _run_hook(command)
    assert result.returncode == 2, (command, result.stdout, result.stderr)
    assert "triage never merges, resolves a thread or deletes" in result.stderr


@needs_powershell
def test_hook_lets_every_call_of_the_table_through_even_with_merge_request_in_the_description():
    commands = [command for row in _calls_rows() for call in row[1:] for command in re.findall(r"`((?:gh|glab) [^`]+)`", call)]
    assert len(commands) >= 12
    for command in commands:
        result = _run_hook(command)
        assert result.returncode == 0, (command, result.stderr)


# Never

def test_never_section_names_every_forbidden_act():
    never = _section("Never")
    for act in ("Never merge", "Never push", "Never commit", "Never edit code", "Never resolve a thread",
                "Never post a reply before the user types the confirmation word"):
        assert act in never, act


# Files

def test_files_section_names_the_file_archive_removal_and_the_table():
    files = _section("Files this command writes")
    assert "`review-comments.md`" in files
    assert "`/jois-code:archive` removes it" in files
    assert "cleanup" not in _text()
    assert "[the file table](../../skills/jois-story-plan/references/plans-files.md)" in files
    assert "no other file in the slice folder" in files
    assert "never stages" in files


# Host and calls

def test_host_section_is_the_one_of_update_pr():
    host = _section("Host")
    update_pr = (TOOLKIT / "commands" / "jois-git" / "update-pr.md").read_text(encoding="utf-8").replace("\r\n", "\n")
    for title in ("### Reading the host", "### Classifying the host", "### Finding glab", "### Wording"):
        shared = update_pr.split(title, 1)[1].split("\n### ", 1)[0].strip()
        assert shared in host, title


def _calls_rows():
    table = _section("Host").split("### Calls", 1)[1]
    rows = [line for line in table.splitlines() if line.startswith("| ") and not line.startswith("| Call") and not line.startswith("|---")]
    return [[cell.strip() for cell in row.strip("|").split("|")] for row in rows]


def test_calls_table_has_a_row_for_each_call_on_both_hosts():
    rows = {row[0]: row for row in _calls_rows()}
    for name in ("Login check", "Open request of the branch", "View", "Review comments", "Conversation comments",
                 "User", "Resolved threads", "Reply to a review comment", "Reply to a conversation comment"):
        assert name in rows, name
        assert len(rows[name]) == 3 and rows[name][1] and rows[name][2]
    assert "`gh api user`" in rows["User"][1] and "`glab api user`" in rows["User"][2]
    assert "gh api graphql" in rows["Resolved threads"][1]
    assert "`resolved`" in rows["Resolved threads"][2]
    assert "-F body=@<path>" in rows["Reply to a review comment"][1]
    assert "-F body=@<path>" in rows["Reply to a review comment"][2]
    assert "`gh api" in rows["Review comments"][1] and "`glab api" in rows["Review comments"][2]


def test_calls_gitlab_paths_use_the_plain_merge_requests_segment():
    host = _section("Host")
    assert "merge_requests" in host
    assert "%67" not in host


# Finding the slice

def test_slice_is_found_from_the_pr_number_or_the_current_branch():
    finding = _section("Finding the slice")
    assert "optional PR number" in finding
    assert "`git branch --show-current`" in finding
    assert "There is no open PR" in finding and "read no comment" in finding


def test_slice_comes_from_the_scope_block_then_the_slice_folders_of_the_branch():
    finding = _section("Finding the slice")
    assert "Scope subsection" in finding and "headed by the slice name" in finding
    assert "`git merge-base --is-ancestor <commit> HEAD`" in finding
    assert "`git merge-base --is-ancestor <commit> origin/<base>`" in finding


def test_slice_two_matches_ask_and_read_no_comment_before_the_answer():
    finding = _section("Finding the slice")
    assert "AskUserQuestion" in finding
    assert "read no comment until the user answers" in finding


def test_slice_reduced_slice_is_restored_before_review_comments_are_read():
    finding = _section("Finding the slice")
    assert "holds `ARCHIVED.md` and no `tasks.md`" in finding
    assert "Restore the working files before you read a comment or `review-comments.md`" in finding
    assert "remove-working-files.mjs <backlog> <slice> --restore" in finding


def test_slice_reduced_slice_with_no_backup_stops_with_the_working_files_gone():
    finding = _section("Finding the slice")
    no_backup = next(line for line in finding.splitlines() if "`Nothing was restored:`" in line)
    assert "working files are gone" in no_backup and "write nothing and stop" in no_backup


def test_slice_an_older_script_without_a_backup_is_not_run():
    finding = _section("Finding the slice")
    assert "`jois-slice-backups`" in finding and "do not run it" in finding
    assert "`Install-Toolkit.ps1`" in finding


def test_restored_files_are_removed_when_no_work_is_left():
    removing = _section("Removing the restored files")
    assert "only when this run restored a reduced slice" in removing
    assert "`open` or `proposed`, or a reply still waits for the confirmation word, keep the files" in removing
    assert "the next archive removes them" in removing
    assert "remove-working-files.mjs <backlog> <slice>`, with no flag" in removing
    assert "Removing the restored files" in _section("Reading the comments")


def test_slice_is_found_in_both_places():
    finding = _section("Finding the slice")
    assert "in `slices/<slice>/` or in `slices/archived/<slice>/`" in finding
    assert "never `archived`" in finding
    assert "`**/slices/**/<slice>/source.json`" in finding
    for name in ("validation.md", "validation.partial.md", "review.md", "ARCHIVED.md"):
        assert f"`**/slices/**/{name}`" in finding
    assert "`**/slices/*/" not in finding
    assert "one slice of one backlog with a folder in both places" in finding


def test_slice_restore_says_that_it_moves_the_slice_back():
    finding = _section("Finding the slice")
    assert "A restore also moves a slice in `slices/archived/<slice>/` back to `slices/<slice>/`. Say so." in finding


def test_restored_slice_is_moved_after_its_files_are_removed():
    removing = _section("Removing the restored files")
    move = "`node <that folder>/move-archived-slices.mjs <backlog> <slice>`"
    assert removing.index("remove-working-files.mjs <backlog> <slice>`") < removing.index(move)
    assert "Do not move the slice" in removing
    assert "say why and that the next archive moves the slice" in removing


# Login and authorship

def test_user_field_is_login_on_github_and_username_on_gitlab():
    assert _fixture("github-user.json")["login"] == "alice"
    assert _fixture("gitlab-user.json")["username"] == "alice"
    assert "login" not in _fixture("gitlab-user.json") and "username" not in _fixture("github-user.json")
    user = {row[0]: row for row in _calls_rows()}["User"]
    assert "`gh api user` (answers `login`)" in user[1]
    assert "`glab api user` (answers `username`)" in user[2]
    assert "(GitLab: the `username`)" in _section("Reading the comments")


def test_gitlab_system_notes_are_skipped():
    notes = [n for d in _fixture("gitlab-discussions.json") for n in d["notes"]]
    assert any(n.get("system") is True for n in notes)
    assert all("system" in n for n in notes if n.get("system"))
    reading = _section("Reading the comments")
    assert "skip every note whose `system` is true" in reading


def test_github_review_summaries_with_a_body_are_comments_to_sort():
    reviews = _fixture("github-reviews.json")
    assert any(r["body"] for r in reviews) and any(not r["body"] for r in reviews)
    for field in ("id", "body", "user"):
        assert all(field in r for r in reviews)
    row = {r[0]: r for r in _calls_rows()}["Review summaries"]
    assert "gh api repos/<owner>/<repo>/pulls/<n>/reviews --paginate" in row[1]
    assert "GitLab has no review summary" in row[2]
    reading = _section("Reading the comments")
    assert 'the "Review summaries" call (GitHub only)' in reading
    assert "a comment to sort when its `body` is not empty" in reading
    assert "recorded as `review-<id>`" in reading and "conversation comment call" in reading


def test_resolved_threads_call_pages_through_review_threads():
    row = {r[0]: r for r in _calls_rows()}["Resolved threads"]
    assert "reviewThreads(first:100,after:$a){pageInfo{hasNextPage endCursor}" in row[1]
    assert "while `pageInfo.hasNextPage` is true" in row[1]


def test_pr_number_is_checked_against_the_current_branch():
    step = _section("Finding the slice").split("1. **Find the PR.**", 1)[1].split("2. **Find the slice.**", 1)[0]
    assert "`headRefName`" in step and "`source_branch`" in step
    assert "`git branch --show-current`" in step
    assert "When they differ" in step and "read no comment and stop" in step


def test_login_decides_own_or_teammate_and_a_bot_is_a_teammate():
    reading = _section("Reading the comments")
    assert 'the "User" call' in reading
    assert "equals the login" in reading and "own" in reading
    assert "teammate" in reading and "a bot included" in reading


def test_login_failure_treats_every_comment_as_a_teammates():
    reading = _section("Reading the comments")
    assert "When the user call fails" in reading
    assert "every comment as a teammate's" in reading and "say so" in reading


def test_login_resolved_threads_are_skipped_and_reading_only_reads():
    reading = _section("Reading the comments")
    assert "Skip every thread the host marks resolved" in reading
    assert "These calls only read from the host" in reading


# Sorting and evidence

def test_sort_has_exactly_four_classes_and_lists_questions_and_praise_apart():
    sorting = _section("Sorting")
    for cls in ("bug", "quality", "story change", "new scope"):
        assert f"| {cls} |" in sorting, cls
    assert "exactly one" in sorting
    assert "question or praise" in sorting
    assert "suggested answer" in sorting and "no entry" in sorting


def test_evidence_each_class_names_what_it_must_show():
    sorting = _section("Sorting")
    assert "acceptance criterion id and its verdict in `validation.md`" in sorting
    assert "a `met` verdict is still cited" in sorting
    assert "`CLAUDE.md` section, rule or wiki line" in sorting
    assert "the story and the criterion" in sorting
    assert "\"Out of scope\" list" in sorting and "the stories' text" in sorting
    assert "Never write an entry without its evidence" in sorting


def test_doubt_between_bug_and_new_scope_asks_and_never_grows_the_scope():
    sorting = _section("Sorting")
    assert "cannot tell a bug from new scope" in sorting
    assert "AskUserQuestion" in sorting and "names the comment and the criterion in doubt" in sorting
    assert "writes no entry for it before the answer" in sorting
    assert "never take the reading that makes the work larger" in sorting


def test_sort_insisting_reviewer_keeps_the_class_and_gets_a_story():
    sorting = _section("Sorting")
    assert "keeps the same class" in sorting
    assert "offers a proposed story" in sorting


# The file

def test_file_entry_shape_and_four_statuses():
    entries = _section("The file")
    assert "- <comment id> | <own or teammate> | <bug, quality, story change or new scope> | <open, fixed, proposed or replied> | <evidence> | <file:line and a short quote>" in entries
    for status in STATUSES:
        assert f"`{status}`" in entries, status
    assert "PR number, the slice and the user's login" in entries


def test_file_rerun_adds_new_comment_ids_only():
    entries = _section("The file")
    assert "adds entries for new comment ids only" in entries
    assert "never writes an entry again for a comment id it holds" in entries
    assert "adds the ids of its posted replies to `Answered:`" in entries


def test_rerun_releases_statuses_before_the_nothing_to_sort_stop():
    reading = _section("Reading the comments")
    steps = re.findall(r"^\d+\. \*\*([^*]+)\*\*(.*)$", reading, re.MULTILINE)
    names = [name for name, _ in steps]
    assert names.index("Rerun.") < names.index("Nothing to sort.")
    rerun = dict(steps)["Rerun."]
    assert "before anything else" in rerun and "becomes `fixed`" in rerun
    nothing = dict(steps)["Nothing to sort."]
    assert "add no entry" in nothing and "no unresolved comment is left that the file does not hold" in nothing
    assert "write no file" not in nothing


def test_answered_ids_are_recorded_so_questions_and_praise_are_not_answered_twice():
    entries = _section("The file")
    assert "then a line `Answered: <comment ids>`" in entries
    assert "the questions and praise included, which have no entry" in entries
    assert "A rerun skips these ids" in entries
    replies = _section("Replies")
    assert "add the id of each comment answered to the `Answered:` line" in replies
    assert "A comment id the file holds, in an entry or on its `Answered:` line, is not sorted or answered again" in _section("Reading the comments")


def test_pipes_inside_evidence_or_quote_are_replaced_so_the_six_fields_hold():
    assert "Write ` / ` in place of any ` | ` inside the evidence or the quote" in _section("The file")


def test_file_bug_and_quality_are_written_open_for_both_author_kinds():
    entries = _section("The file")
    assert "bug or quality" in entries and "`open`, whoever wrote the comment" in entries
    assert "asks no question for the user's own comment" in entries


# Story change and new scope

def test_story_change_and_new_scope_start_jois_story_propose_with_the_skill_tool():
    stories = _section("Story change and new scope")
    assert "`jois-story-propose` with the Skill tool" in stories
    assert "Supersedes: <ID> <Title>" in stories
    assert "writes no story itself" in stories
    assert "`proposed` when a story was written" in stories and "`open` when the user declined" in stories
    assert "new scope does not hold up the PR" in stories


def test_story_change_sends_the_slice_back_to_plan_and_a_rerun_sets_it_fixed():
    stories = _section("Story change and new scope")
    assert "redrawn with `jois-story-plan`" in stories
    assert "`UC-<slice>.md` lists the superseding story by Title" in stories
    assert "set a story-change entry to `fixed`" in stories
    assert "set it to `replied`" in stories


# Replies

def test_replies_cite_evidence_are_shown_together_and_wait_for_one_word():
    replies = _section("Replies")
    assert "one reply per comment" in replies and "citing its entry's evidence" in replies
    assert "Show every draft" in replies
    assert "one confirmation word" in replies and "End the turn" in replies
    assert "posts exactly the listed replies" in replies
    assert "\"Looks good\" is not the word" in replies
    assert "A later run names a new word" in replies


def test_replies_body_comes_from_a_file_under_scratch_and_a_thread_is_never_resolved():
    replies = _section("Replies")
    assert "`.scratch/triage-reply.md`" in replies and "never inline" in replies
    assert "-F body=@<path>" in replies
    assert "Never resolve a thread" in replies
    assert "a fix is coming" in replies


def test_replies_status_becomes_replied_only_when_nothing_else_is_owed():
    replies = _section("Replies")
    assert "set the entry to `replied`" in replies
    assert "stays `open` until apply sets it `fixed`" in replies


def test_declining_a_bug_or_quality_entry_posts_the_reply_then_sets_replied():
    declining = _section("Declining an entry")
    assert "comment of a bug or quality entry is wrong" in declining
    assert "After the word and the posted reply, set that entry to `replied`" in declining
    assert "treat `replied` as done" in declining
    assert "unless the user declines it (see Declining an entry)" in _section("Replies")


def test_reply_bodies_reuse_one_scratch_file_and_need_no_rm():
    replies = _section("Replies")
    assert "`.scratch/triage-reply.md`, overwriting it for each reply" in replies
    assert not any(tool.startswith("Bash(rm") for tool in _allowed_tools())


def test_closing_line_names_the_run_command():
    closing = _section("Next step")
    assert "`/jois-code:run slice <backlog>/<slice>`" in closing
    assert "fixes, validates, archives and refreshes the PR" in closing


def test_an_unproven_defect_claim_is_listed_apart_with_its_evidence():
    sorting = _section("Sorting")
    assert "claims a defect the evidence does not show" in sorting


def test_a_story_reply_claims_a_proposal_only_when_one_was_written():
    replies = _section("Replies")
    assert "a story was proposed only when `jois-story-propose` wrote one in this run" in replies


def test_a_slice_the_restore_did_not_move_is_left_in_place():
    assert "only when the restore printed a `moved:` line" in _section("Removing the restored files")
