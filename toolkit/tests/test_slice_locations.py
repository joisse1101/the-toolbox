"""Every search for a slice in a command or a guideline covers slices/<slice>/ and slices/archived/<slice>/."""
import re
from pathlib import Path

import pytest

TOOLKIT = Path(__file__).resolve().parents[1]
# plans-files.md holds the .gitignore block. Its rules ignore files and search for nothing, and they have their own tests.
NO_SEARCHES = {"plans-files.md"}
FILES = sorted((TOOLKIT / "commands").rglob("*.md")) + sorted(
    path for path in (TOOLKIT.parent / "viewer" / "shared" / "guidelines").glob("*.md")
    if path.name not in NO_SEARCHES
)

# Allowed: a write permission, because commands write only into an open slice. Prose that names the open folder of a
# slice as a place is no glob and no git call, so neither pattern below picks it up.
WRITE_PERMISSION = re.compile(r"\b(?:Write|Edit)\(\*\*/slices/\*/[\w.-]+\)")
PATH_TOKEN = re.compile(r"[^\s`\"'()]*slices/[^\s`\"'()]*")
GIT_CALL = re.compile(r"`(git [^`]*)`")
OPEN_SLICE_PATH = re.compile(r"slices>?/(?:<slice>|<word>|\*)")
ARCHIVED_PATH = re.compile(r"slices>?/archived/")


def _misses(line):
    line = WRITE_PERMISSION.sub("", line)
    globs = [
        token for token in PATH_TOKEN.findall(line)
        if "*" in token and "slices/**/" not in token and "slices/archived/" not in token
    ]
    calls = [
        call for call in GIT_CALL.findall(line)
        if OPEN_SLICE_PATH.search(call) and not ARCHIVED_PATH.search(call)
    ]
    return globs + calls


@pytest.mark.parametrize("path", FILES, ids=lambda path: f"{path.parent.name}/{path.name}")
def test_every_slice_search_covers_the_archived_folder(path):
    lines = path.read_text(encoding="utf-8").splitlines()

    misses = [f"line {number}: {found}" for number, line in enumerate(lines, 1) for found in _misses(line)]

    assert misses == []


@pytest.mark.parametrize("line", [
    "Glob `**/<backlog>/slices/<slice>/tasks.md`.",
    "Glob `**/<word>/slices/*/source.json`.",
    "Glob `**/slices/<word>/ARCHIVED.md`.",
    "`Glob` `<data folder>/*/slices/*/*.md`",
    "(`git ls-tree --name-only feat/<slice> -- <dataFolder>/<backlog>/slices/<slice>/`)",
    "`git status --porcelain -- <slices>/<slice>`",
])
def test_a_one_place_search_is_a_miss(line):
    assert _misses(line)


@pytest.mark.parametrize("line", [
    "Glob `**/<backlog>/slices/**/<slice>/tasks.md`.",
    "`git ls-tree <ref> -- <path>/slices/<slice>/ <path>/slices/archived/<slice>/`",
    "allowed-tools: Read, Write(**/slices/*/review.md), Edit(**/slices/*/decisions.md)",
    "Write `slices/<slice>/review-comments.md` in the slice folder.",
])
def test_both_places_permissions_and_places_are_no_miss(line):
    assert not _misses(line)
