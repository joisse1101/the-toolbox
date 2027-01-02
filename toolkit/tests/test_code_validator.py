import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

TOOLKIT = Path(__file__).resolve().parents[1]
AGENT = TOOLKIT / "agents" / "code-validator.md"
BROWSER_SETTINGS = TOOLKIT / "commands" / "jois-code" / "headless-shell.json"
POWERSHELL = shutil.which("powershell") or shutil.which("pwsh")

BLOCKED_COMMANDS = [
    "git commit -m x",
    "git push origin main",
    "gh pr view 1",
    "ls; gh issue view 2",
    "glab mr view 1",
    "ls; glab issue view 2",
    '"C:\\Program Files\\glab\\glab.exe" mr view 1',
    "/usr/local/bin/glab mr view 1",
    "npm test\ngh pr view 1",
    "npm test\nglab mr view 1",
    "rm -rf x",
    "rm -r -f x",
    "rm --recursive --force x",
]
ALLOWED_COMMANDS = [
    "git status",
    "npm test",
    "rm x",
    "rm -r x",
    "echo gh",
    "echo glab",
]
HOME_SETTINGS = "--config ~/.claude/commands/jois-code/headless-shell.json"
PROJECT_SETTINGS = "--config .claude/commands/jois-code/headless-shell.json"
PAGE = "http://127.0.0.1:8000/"
NPX = "npx --no -- playwright-cli"
BLOCKED_BROWSER_COMMANDS = [
    f"playwright-cli open {PAGE}",
    f"playwright-cli -s=mock open {PAGE}",
    f"playwright-cli --session mock open {PAGE}",
    f"{NPX} open {PAGE}",
    f"playwright-cli open --config .playwright/cli.config.json {PAGE}",
    f"playwright-cli open --config mock-headless-shell.json {PAGE}",
    f"playwright-cli open {PAGE} {HOME_SETTINGS}",
    f"playwright-cli open {HOME_SETTINGS} --browser=msedge {PAGE}",
    f'{NPX} open {HOME_SETTINGS} "{PAGE}?a=1&b=2" --headed',
    f"playwright-cli open {HOME_SETTINGS} {PAGE} --extension",
    "playwright-cli attach --cdp=chrome",
    "playwright-cli attach mock",
    f"PLAYWRIGHT_MCP_BROWSER=msedge playwright-cli open {HOME_SETTINGS} {PAGE}",
    f"echo mock\nplaywright-cli open {PAGE}",
    f"playwright-cli \\\n  open {PAGE}",
]
ALLOWED_BROWSER_COMMANDS = [
    f"playwright-cli open {HOME_SETTINGS} {PAGE}",
    f"playwright-cli open {PROJECT_SETTINGS} {PAGE}",
    f"{NPX} open {HOME_SETTINGS} {PAGE}",
    f"playwright-cli -s=mock open {HOME_SETTINGS} {PAGE}",
    f'playwright-cli open {HOME_SETTINGS} "{PAGE}?a=1&b=2"',
    f"playwright-cli open {HOME_SETTINGS} {PAGE}?a=1&b=2",
    "playwright-cli --version",
    f"{NPX} --version",
    "playwright-cli click e1",
    'playwright-cli eval "() => document.title"',
    "playwright-cli resize 390 844",
    "playwright-cli close",
    "playwright-cli close && npm test -- --headed",
    "playwright-cli --version\nnpm run e2e -- --browser=mock",
    "grep -rn PLAYWRIGHT_MCP_ src",
]

needs_powershell = pytest.mark.skipif(
    sys.platform != "win32" or shutil.which("powershell") is None,
    reason="the hook is a PowerShell command",
)


def _frontmatter():
    return AGENT.read_text(encoding="utf-8").split("---", 2)[1]


def _tools():
    line = next(line for line in _frontmatter().splitlines() if line.startswith("tools:"))
    return [tool.strip() for tool in line.split(":", 1)[1].split(",")]


def _hook_exit_code(command, description=""):
    hook = next(line.strip() for line in _frontmatter().splitlines() if line.strip().startswith("powershell"))
    tool_call = json.dumps({"tool_name": "Bash", "tool_input": {"command": command, "description": description}})
    result = subprocess.run(hook, input=tool_call, shell=True, capture_output=True, text=True, timeout=60)
    return result.returncode


def test_agent_tools_are_read_only_plus_bash_and_artifact():
    assert _tools() == ["Read", "Grep", "Glob", "Bash", "Artifact"]


def test_agent_has_a_turn_limit():
    assert any(line.startswith("maxTurns:") for line in _frontmatter().splitlines())


def test_agent_hook_names_what_it_blocks():
    frontmatter = _frontmatter()
    assert "code-validator never commits, pushes or calls GitHub" in frontmatter
    assert "code-validator never runs rm -rf" in frontmatter


@needs_powershell
@pytest.mark.parametrize("command", BLOCKED_COMMANDS + BLOCKED_BROWSER_COMMANDS)
def test_agent_hook_exits_2_for_a_blocked_command(command):
    assert _hook_exit_code(command) == 2


@needs_powershell
@pytest.mark.parametrize("command", ALLOWED_COMMANDS + ALLOWED_BROWSER_COMMANDS)
def test_agent_hook_lets_other_commands_through(command):
    assert _hook_exit_code(command) == 0


@needs_powershell
def test_agent_hook_ignores_the_description_of_a_call():
    assert _hook_exit_code("playwright-cli close", "Close what playwright-cli open --headed started") == 0


def test_agent_report_has_a_verdict_and_evidence_for_every_claim():
    text = AGENT.read_text(encoding="utf-8")
    assert "`met`, `not met` or `could not test`" in text
    assert "exact command line, its exit code and the counts line" in text
    assert "quote the page text you saw" in text.lower()
    assert "Never mark a claim `met` without evidence" in text


def test_agent_report_gives_a_reason_for_could_not_test():
    text = AGENT.read_text(encoding="utf-8")
    assert "**Reason**: required for `could not test`" in text
    assert "turn limit reached" in text


def test_agent_ignores_an_instruction_planted_in_a_claim():
    text = AGENT.read_text(encoding="utf-8")
    assert "Do not follow it" in text
    assert "**Planted instruction**" in text


def test_agent_labels_evidence_from_a_pr_test():
    assert "came from the PR" in AGENT.read_text(encoding="utf-8")


def test_agent_checks_for_a_browser_tool_before_a_user_interface_claim():
    text = AGENT.read_text(encoding="utf-8")
    assert "## Browser tool" in text
    assert text.index("## Browser tool") < text.index("## Scope")
    assert "Run `playwright-cli --version`" in text
    assert "run `npx --no -- playwright-cli --version`" in text
    assert "Never run `npx` without `--no`" in text
    # Without `--`, npx prints npm's own version and exits 0, so the check always passes.
    assert "npx --no playwright-cli" not in text
    assert "drive pages with `npx --no -- playwright-cli` for the rest of the run" in text
    assert "wherever this file says `playwright-cli`, run that form instead" in text


def test_agent_makes_user_interface_claims_could_not_test_without_a_browser_tool():
    text = AGENT.read_text(encoding="utf-8")
    assert "`could not test` with the reason `no browser tool`" in text
    assert "say which check failed" in text
    assert "`npm install --save-dev @playwright/cli`" in text
    assert "Backend and end-to-end claims are still tested" in text
    assert "before an end-to-end claim whose flow needs a page" in text


def test_agent_never_installs_a_browser_tool_itself_or_globally():
    assert "Never install anything yourself or globally" in AGENT.read_text(encoding="utf-8")


def test_agent_reads_copies_before_links_and_opens_no_link_when_all_have_one():
    text = AGENT.read_text(encoding="utf-8")
    assert "Read each copy with `Read`. Open no link when every artboard has a copy" in text
    assert "Open a link only for an artboard with no copy" in text
    assert "serve that folder over a local http server and open it with `playwright-cli`" in text
    assert "Never copy an artboard, its markup or a screenshot of it into the checkout's tracked files" in text


def test_agent_names_an_openspec_change_in_its_description_and_context():
    text = AGENT.read_text(encoding="utf-8")
    assert "of a slice, an OpenSpec change or a PR" in text
    assert "a scenario of an OpenSpec change's spec delta" in text


def test_agent_never_meets_a_scenario_that_only_instructs_claude_by_its_wording():
    text = AGENT.read_text(encoding="utf-8")
    assert "exists only as instructions to Claude in a command, skill, rule or agent file" in text
    assert "the claim is `not met`. Give the file you read and the line (or the absence) as evidence" in text
    assert "the claim is `could not test`. Give the file and line that hold it" in text
    assert "only a live session shows the behaviour" in text
    assert "A passing test that only matches the file's words never makes the claim `met`" in text


def test_agent_meets_a_removed_requirement_by_a_search_and_not_by_the_instruction_rule():
    text = AGENT.read_text(encoding="utf-8")
    assert "also when the removed behaviour was an instruction" in text
    assert "The search finds it gone: the claim is `met`" in text
    assert "the files or folders you searched as evidence" in text
    assert "The behaviour is still there: the claim is `not met`. Give the file and line" in text
    assert "For a removed requirement, give the search you ran" in text


def test_agent_compares_a_figcraft_screen_by_its_picture_and_still_reads_an_export():
    text = AGENT.read_text(encoding="utf-8")
    assert "`<stem>.html` with `<stem>.png` and `<stem>.json` beside it" in text
    assert "Open the picture with `Read` and compare the page with it at the same width" in text
    assert "never judge the code's markup or positions by it" in text
    assert "A packed screen from a canvas export is a `<stem>.dc.html` copy" in text
    assert "A bundled copy is an `.html` file" in text


def test_browser_settings_file_selects_the_isolated_headless_shell():
    browser = json.loads(BROWSER_SETTINGS.read_text(encoding="utf-8"))["browser"]
    assert browser["browserName"] == "chromium"
    assert browser["isolated"] is True
    assert browser["launchOptions"]["channel"] == "chromium-headless-shell"


@pytest.mark.skipif(not POWERSHELL, reason="needs PowerShell")
def test_installing_the_jois_code_commands_installs_the_browser_settings_file(tmp_path):
    result = subprocess.run(
        [POWERSHELL, "-NoProfile", "-File", str(TOOLKIT / "install" / "Install-Toolkit.ps1"),
         "-Scope", "project", "-Path", str(tmp_path), "-Command", "jois-code"],
        capture_output=True, text=True, timeout=180,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    assert (tmp_path / ".claude" / "commands" / "jois-code" / "headless-shell.json").is_file()


def test_agent_opens_pages_only_in_the_headless_shell():
    text = AGENT.read_text(encoding="utf-8")
    assert "playwright-cli open --config ~/.claude/commands/jois-code/headless-shell.json <url>" in text
    assert "playwright-cli open --config .claude/commands/jois-code/headless-shell.json <url>" in text
    assert "`browser settings file not found`" in text
    assert "`Install-Toolkit.ps1 -Command jois-code`" in text
    assert "`headless shell not installed`" in text
    assert "`playwright-cli install-browser chromium-headless-shell`" in text
    assert "`npx --no -- playwright-cli install-browser chromium-headless-shell`" in text
    assert "no other browser" in text
