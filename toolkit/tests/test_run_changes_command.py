"""One test per requirement of the code-multi-change-run delta, read against the command's text."""
import re
from pathlib import Path

import check_toolkit

TOOLKIT = Path(__file__).resolve().parents[1]
COMMAND = TOOLKIT / "commands" / "jois-code" / "run-changes.md"
SLICES = TOOLKIT / "commands" / "jois-code" / "run-slices.md"


def _read(path):
    return path.read_text(encoding="utf-8").replace("\r\n", "\n")


def _text():
    return _read(COMMAND)


def _frontmatter():
    return _text().split("---", 2)[1]


def _tools():
    line = next(line for line in _frontmatter().splitlines() if line.startswith("allowed-tools:"))
    return [tool.strip() for tool in line.split(":", 1)[1].split(", ")]


def _section(title):
    return _text().split(f"\n## {title}\n", 1)[1].split("\n## ", 1)[0]


def _start_flags(path):
    """The flags of every start line, with each command's own names taken out."""
    lines = [line for line in _read(path).splitlines() if "claude --bg" in line and '"/jois-code:run ' in line]
    return [re.search(r"claude (--bg .*?) --name ", line).group(1) for line in lines]


def test_take_it_away_can_start_the_command():
    assert "disable-model-invocation" not in _frontmatter()
    assert "commands/jois-code/run-changes.md" in check_toolkit.MODEL_STARTABLE_COMMANDS
    assert 'description: "Start only when the user asks or from /jois-code:take-it-away.' in _frontmatter()
    assert 'version: "1.0.0"' in _frontmatter()


def test_run_takes_several_openspec_changes():
    part = _section("Arguments")
    assert "[<name> ...]" in part
    assert "ask which to build and start nothing before the answer" in part
    assert '"/jois-code:run change <name> --unattended"' in _section("Starting a change")


def test_run_orders_changes_by_their_depends_on_lines():
    assert "The run order" in _section("Reading the queue")
    assert "Pass over one that needs a change which is neither merged nor ready" in _section("Starting a change")


def test_run_checks_the_named_changes_first():
    checks = _section("Project checks")
    assert "before anything is created" in checks
    assert "openspec validate <name> --strict" in checks
    assert "validated by its own session" in checks
    assert "`openspec-<stage>-change` nor `opsx:<stage>`" in checks
    for kind in ("`unknown`", "`cycle`", "`unmet`"):
        assert kind in _section("Reading the queue")


def test_run_checks_the_branches_and_the_tree_first():
    queue = _section("Reading the queue")
    assert "`conflict`" in queue and "add a `Depends on:` line" in queue
    assert "`foreign-branch`" in queue
    assert "built elsewhere" in _section("The ready list")
    message = _section("The check message")
    assert "`userCheckout.uncommitted` and `userCheckout.commitsNotOnDefault`" in message


def test_run_resumes_on_a_change_branch():
    assert "Merged and ready changes are passed over" in _section("Resuming")
    assert "comes first" in _section("Resuming")
    assert "`order` does not start with `buildWorktree.change`, stop and name the files" in _section("Project checks")


def test_run_gives_each_change_its_own_branch():
    part = _section("Starting a change")
    assert "switch --no-track -c feat/<name> <startFrom>" in part
    assert "missingFromBranch" in part and "the user must rebase the branch" in part


def test_run_brings_each_changes_state_to_its_branch():
    part = _section("Starting a change")
    assert 'change-proposal.mjs copy <name> --to "<work>"' in part
    assert 'commit -m "docs(openspec): propose <name>" -- <folder>' in part
    assert part.index("docs(openspec): propose") < part.index("docs(openspec): record answers") < part.index("claude --bg")


def test_a_proposal_already_on_the_starting_point_is_not_committed_again():
    part = _section("Starting a change")
    assert "When `onStart` is true" in part
    assert "skip steps 2 and 3, so there is no proposal commit and no removal, and the user's copy stays" in part
    assert "`onStart`" in _section("Reading the queue")
    assert "`onBranch` and `onStart` are both false" in _section("Project checks")
    assert "`copy.differs`" in _section("The check message")


def test_run_isolates_a_blocked_change():
    part = _section("A blocked change")
    assert 'commit -m "chore(<name>): wip, run stopped at <stage>" -- <path>' in part
    assert "even while checks fail" in part
    assert "Never retry it in this run" in part
    assert "explicit path" in part
    end = _section("Waiting and the end of a change")
    assert "comes from its branch, never from the log" in end
    assert "blocked at `archive`" in end
    assert end.index("Keep `lastLine`") < end.index("run `claude stop <id>`")


def test_the_queue_makes_only_three_kinds_of_commit():
    rules = _section("Rules")
    assert "exactly three kinds of commit: the proposal commit, the answers commit and the `wip` commit" in rules
    assert "never with `git add .` or `-A`" in rules


def test_run_skips_the_dependents_of_a_blocked_change():
    part = _section("A blocked change")
    assert "directly or through another, are not started, and the others go on" in part
    assert "Show the `wip` commit of a blocked one" in _section("The ready list")


def test_run_ends_entirely_when_no_change_could_continue():
    part = _section("When the run ends entirely")
    for needed in ("Workspace not trusted", "CRITICAL, WARNING or SUGGESTION", "confirmation word", "usage limit", "commit in the build worktree fails"):
        assert needed in part
    assert "Except after a failed commit, first isolate the current change" in part


def test_run_ends_with_one_summary_per_branch():
    part = _section("The ready list")
    for needed in ("`base`", "`commits`", "`decisions`", "fix rounds", "verify warnings", "`readyStack`", "needs the user"):
        assert needed in part
    assert "/jois-git:write-pr stack <branch>" in part
    assert "It changes nothing" in _section("Arguments")


def test_each_change_is_built_in_its_own_session():
    start = _section("Starting a change")
    line = (
        "claude --bg --model <model> --permission-mode auto --strict-mcp-config "
        '--name change-queue-<name> "/jois-code:run change <name> --unattended"'
    )
    assert start.count(line) == 2
    assert "MSYS_NO_PATHCONV=1" in start
    assert "The default is `opus`" in _section("Arguments")
    assert "never run a stage here, also when there is only one change" in _section("Rules")
    assert "say what is being built" in _section("Project checks")
    assert "dangerously" not in _text() and "bypassPermissions" not in _text()


def test_the_start_line_has_the_flags_of_the_slice_queue():
    changes = _start_flags(COMMAND)
    assert len(changes) == 2
    assert changes == _start_flags(SLICES)


def test_changes_are_built_outside_the_users_checkout():
    assert "except through `change-proposal.mjs remove`" in _section("Rules")
    assert "git worktree add --detach" in _section("The build worktree")
    end = _section("The end")
    assert "switch --detach" in end and "failed commit" in end


def test_the_copy_of_a_committed_proposal_is_removed():
    part = _section("Starting a change")
    assert "change-proposal.mjs remove <name> --commit <hash>" in part
    assert "removed and that the change is now on `feat/<name>`" in part
    assert "which files the script names" in part
    assert '--grep="^docs(openspec): propose <name>$" <defaultBranch>..feat/<name>' in part
    assert "the user's copy stays" in part


def test_answers_reach_the_session():
    assert "answered by the user before the run" in _section("The build worktree")
    assert "An answer in it is not asked again" in _section("The build worktree")
    assert 'commit -m "docs(openspec): record answers for <name>" -- <folder>/decisions.md' in _section("Starting a change")


def test_run_shows_the_order_and_asks_only_what_is_open():
    part = _section("The check message")
    assert "Before you create a branch, a worktree or a session, show one message" in part
    assert "Ask only when something is open, all at once" in part
    for needed in ("`sharedCapabilities`", "`copy.differs`", "`reason` is a question", "local environment file", "proposal copy is removed"):
        assert needed in part
    assert "Never read or print their content" in part


def test_the_queue_publishes_nothing_and_holds_only_its_tools():
    assert "Never push, open, change or merge a PR" in _section("Rules")
    tools = _tools()
    assert not [t for t in tools if re.search(r"git .*push|\bgh\b|\bglab\b|\brm\b", t)]
    assert not [t for t in tools if t in ("Bash", "PowerShell", "Skill", "Bash(git:*)")]
    for script in ("read-change-queue.mjs", "change-proposal.mjs", "wait-for-session.mjs"):
        assert f"Bash(node *jois-story-plan*{script}*)" in tools
