"""One test per requirement of the spec code-slice-queue, read against the command's text."""
import re
from pathlib import Path

import check_toolkit

TOOLKIT = Path(__file__).resolve().parents[1]
COMMAND = TOOLKIT / "commands" / "jois-code" / "run-slices.md"


def _text():
    return COMMAND.read_text(encoding="utf-8").replace("\r\n", "\n")


def _frontmatter():
    return _text().split("---", 2)[1]


def _tools():
    line = next(line for line in _frontmatter().splitlines() if line.startswith("allowed-tools:"))
    return [tool.strip() for tool in line.split(":", 1)[1].split(", ")]


def _section(title):
    return _text().split(f"\n## {title}\n", 1)[1].split("\n## ", 1)[0]


def test_take_it_away_can_start_the_command():
    assert "disable-model-invocation" not in _frontmatter()
    assert "commands/jois-code/run-slices.md" in check_toolkit.MODEL_STARTABLE_COMMANDS
    assert 'description: "Start only when the user asks or from /jois-code:take-it-away.' in _frontmatter()
    assert re.search(r'version: "\d+\.\d+\.\d+"', _frontmatter())


def test_the_queue_takes_planned_slices():
    part = _section("Arguments")
    assert "planned and not archived" in part
    assert "No name means the same for every backlog" in part
    queue = _section("Reading the queue")
    assert "say the plan must reach the default branch first" in queue
    assert "`ignored`" in queue


def test_the_queue_orders_slices_by_what_they_need():
    assert "The run order" in _section("Reading the queue")
    assert "`cycle`" in _section("Reading the queue")
    assert "Propose the needed slices from `preconditions`" in _section("The check message")
    assert "Pass over one that needs a slice which is neither merged nor ready" in _section("Starting a slice")


def test_the_queue_checks_once_before_it_starts():
    part = _section("The check message")
    assert "Before you create a branch, a worktree or a session, show one message" in part
    assert "Ask only when something is open, all at once" in part
    assert 'also "TBC, not blocking"' in part
    assert "local environment file" in part
    assert "Never read or print their content" in part
    assert "answered by the user before the run" in _section("Starting a slice")
    assert "Write every answer to `<build>/.scratch/slice-queue/answers.md` before the first start" in _section("The build worktree")


def test_each_slice_is_built_in_a_fresh_session_in_one_build_worktree():
    start = _section("Starting a slice")
    line = (
        "claude --bg --model <model> --permission-mode auto --strict-mcp-config "
        '--name slice-queue-<backlog>-<slice> "/jois-code:run slice <backlog>/<slice> --no-pr"'
    )
    assert start.count(line) == 2
    assert "MSYS_NO_PATHCONV=1" in start
    assert "Workspace not trusted" in start
    assert "The default is `opus`" in _section("Arguments")
    assert "dangerously" not in _text() and "bypassPermissions" not in _text()
    assert "git worktree add --detach" in _section("The build worktree")
    assert "say which slice is being built" in _section("Project checks")
    assert "something that is no slice, such as a change of `/jois-code:run-changes`: name `buildWorktree.branch`" in _section("Project checks")
    assert "Never change a file or a branch of the user's checkout" in _section("Rules")


def test_each_slice_gets_its_own_branch():
    part = _section("Starting a slice")
    assert "switch --no-track -c feat/<slice> <startFrom>" in part
    assert "missingFromBranch" in part
    assert "`conflicts`" in _section("The check message")
    assert "built elsewhere" in _section("The ready list")


def test_a_blocked_slice_does_not_stop_the_others():
    part = _section("A blocked slice")
    assert "Never retry it in this run" in part
    assert 'commit -m "chore(<slice>): wip, run stopped at <stage>" -- <path>' in part
    assert "When that commit fails, show the output and end the queue" in part
    assert "usage limit" in part
    end = _section("Waiting and the end of a slice")
    assert "comes from its branch, never from the log" in end
    assert end.index("Keep `lastLine`") < end.index("run `claude stop <id>`")


def test_the_queue_picks_up_new_plans():
    part = _section("New plans")
    assert "Only a run started without slice names" in part
    assert "`needs.source` is `line` and `openDecisions` is empty" in part
    assert "needing the user" in part
    assert "Read the queue again before each start" in _section("Starting a slice")


def test_the_queue_ends_with_a_ready_list():
    part = _section("The ready list")
    for needed in ("`base`", "validation result", "`knownLimits`", "`archive:`", "`movedAfterTest`", "`readyStack`"):
        assert needed in part
    assert "/jois-git:write-pr stack <branch>" in part
    assert "It changes nothing" in _section("Arguments")


def test_the_queue_resumes_from_the_branches():
    assert "Merged and ready slices are passed over" in _section("Resuming")
    part = _section("The build worktree")
    assert "puts `buildWorktree.slice` first" in part
    assert "`wip` commit" in _section("Resuming")


def test_the_queue_publishes_nothing():
    assert "Never push, open, change or merge a PR" in _section("Rules")
    assert "switch --detach" in _section("The end")
    assert not [t for t in _tools() if re.search(r"git .*push|\bgh\b|\bglab\b", t)]
    assert not [t for t in _tools() if t in ("Bash", "PowerShell", "Skill", "Bash(git:*)")]
