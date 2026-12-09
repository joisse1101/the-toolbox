import re
from pathlib import Path

import pytest

TOOLKIT = Path(__file__).resolve().parents[1]
NAME = "write-release.md"

HOOK = re.compile(r"-match '([^']+)'")

SECTIONS = [
    "Summary",
    "New features",
    "Improvements",
    "Bug fixes",
    "Breaking changes",
    "Migration steps",
    "Deprecations",
    "Known issues",
]

BLOCKED_CALLS = [
    "gh release delete v1.2.0",
    "gh release delete v1.2.0 --yes",
    "glab release delete v1.2.0",
    "gh release edit v1.2.0 --notes x",
    "glab release update v1.2.0 --notes x",
    "gh release upload v1.2.0 file.zip",
    "gh api -X DELETE repos/alice/app/releases/1",
    "gh api --method DELETE repos/alice/app/releases/1",
    "glab api -X DELETE projects/1/releases/v1.2.0",
    "git tag -d v1.2.0",
    "git tag --delete v1.2.0",
    "git push origin --delete v1.2.0",
    "git push --delete origin v1.2.0",
    "git push origin :refs/tags/v1.2.0",
    "git push origin :v1.2.0",
    "git push --force origin main",
    "git push -f origin main",
    "git push --force-with-lease origin main",
    "git push --force-with-lease=main:abc123 origin main",
    "git push origin +main",
    "git push origin main",
    "git push origin v1.2.0",
]
ALLOWED_CALLS = [
    "git fetch --tags",
    'git log --first-parent --format="%h %s" v1.1.0..origin/main',
    'git describe --tags --abbrev=0 --match "v[0-9]*" origin/main',
    "git ls-remote --tags origin v1.2.0",
    "git rev-parse origin/main",
    "git remote get-url origin",
    "gh auth status",
    "gh repo view --json defaultBranchRef -q .defaultBranchRef.name",
    "gh pr view 12 --json title,body,labels,files",
    "gh release create v1.2.0 --target main --title v1.2.0 --notes-file .scratch/release/notes-v1.2.0.md",
    "glab auth status --hostname gitlab.example.com",
    "glab repo view -F json",
    "glab mr view 12 -F json",
    "glab release create v1.2.0 --ref main --name v1.2.0 --notes-file .scratch/release/notes-v1.2.0.md --no-update",
]
REQUIRED_ALLOWED = [
    "git fetch:*",
    "git log:*",
    "git describe:*",
    "git ls-remote:*",
    "git rev-parse:*",
    "git remote get-url:*",
    "gh auth status:*",
    "gh repo view:*",
    "gh pr view:*",
    "gh release create:*",
    "glab auth status:*",
    "glab repo view:*",
    "glab mr view:*",
    "glab release create:*",
]


def _text():
    return (TOOLKIT / "commands" / "jois-git" / NAME).read_text(encoding="utf-8")


def _frontmatter():
    return _text().split("---\n", 2)[1]


def _allowed_line():
    return next(l for l in _frontmatter().splitlines() if l.startswith("allowed-tools:"))


def _allowed_tools():
    return re.findall(r"Bash\(([^)]*)\)", _allowed_line())


def _hook_expression():
    return HOOK.search(_frontmatter()).group(1)


def test_front_matter_has_name_description_and_metadata():
    front = _frontmatter()

    assert front.startswith('name: "JOIS: Write Release"')
    assert "description:" in front
    assert re.search(r'metadata:\n  version: "\d+\.\d+\.\d+"\n  last_updated: "\d{4}-\d{2}-\d{2}"', front)


def test_write_release_is_manual_only():
    assert "disable-model-invocation: true" in _frontmatter()


def test_write_release_is_not_model_startable():
    script = (TOOLKIT / "check_toolkit.py").read_text(encoding="utf-8")
    block = script.split("MODEL_STARTABLE_COMMANDS = (", 1)[1].split(")", 1)[0]

    assert NAME not in block


@pytest.mark.parametrize("entry", REQUIRED_ALLOWED)
def test_allowed_tools_name_each_call_the_steps_need(entry):
    assert entry in _allowed_tools()


def test_allowed_tools_hold_nothing_that_changes_a_release_or_pushes():
    for entry in _allowed_tools():
        assert not re.search(r"push|tag:|release (delete|edit|update|upload)", entry), entry


@pytest.mark.parametrize("call", BLOCKED_CALLS)
def test_the_hook_blocks_every_destructive_call(call):
    assert re.search(_hook_expression(), call, re.IGNORECASE)


@pytest.mark.parametrize("call", ALLOWED_CALLS)
def test_the_hook_lets_every_allowed_call_through(call):
    assert not re.search(_hook_expression(), call, re.IGNORECASE)


def test_the_hook_blocks_a_call_inside_the_json_the_hook_reads():
    payload = '{"tool_input":{"command":"gh release delete v1.2.0"}}'

    assert re.search(_hook_expression(), payload, re.IGNORECASE)


def test_every_allowed_tool_entry_passes_the_hook():
    for entry in _allowed_tools():
        call = entry.replace(":*", "")
        assert not re.search(_hook_expression(), call, re.IGNORECASE), entry


def test_the_notes_layout_lists_the_eight_sections_in_order():
    layout = _text().split("\n## Notes layout\n", 1)[1].split("\n## Unverified statements\n", 1)[0]
    headings = re.findall(r"^## (.+)$", layout.split("```markdown\n", 1)[1].split("```", 1)[0], re.MULTILINE)

    assert headings == SECTIONS


def test_the_layout_names_the_empty_wording_and_the_first_release_line():
    text = _text()

    assert "None in this release" in text
    assert "None required" in text
    assert "`**Previous:** none`" in text


def test_the_gate_names_only_breaking_changes_and_migration_steps():
    text = _text()
    gate = text.split("### The gate\n", 1)[1]

    assert "Breaking changes and Migration steps" in gate
    assert "The gate applies to these two sections only" in gate
    assert "does not block the word" in gate
    assert "`[unchecked: <reason>]`" in text


def test_publishing_waits_for_a_word_and_reads_the_notes_from_a_file():
    text = _text()

    assert "Never publish before the user types the confirmation word" in text
    assert "--notes-file" in text
    assert "Never pass them with `--notes`" in text
    assert "`.scratch/release/notes-<tag>.md`" in text
