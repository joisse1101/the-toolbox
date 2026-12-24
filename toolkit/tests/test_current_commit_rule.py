import re
from pathlib import Path

import pytest

COMMANDS = Path(__file__).resolve().parents[1] / "commands"

# Each entry is a phrase of one sentence that says which later changes leave a record current.
RULE_SENTENCES = [
    ("jois-code/apply.md", "git diff --name-only <commit> HEAD"),
    ("jois-code/run.md", "git diff --name-only <commit> HEAD"),
    ("jois-code/archive.md", "git diff --name-only <tested commit>"),
    ("jois-code/archive.md", "A `Tested commit:` that is not current"),
    ("jois-code/archive.md", "by the same rule as `validation.md`"),
    ("jois-code/archive.md", "its reviewed commit is out of date"),
    ("jois-code/archive.md", "A rerun after the wiki commit"),
    ("jois-git/write-pr.md", "git diff --name-only <commit> HEAD"),
    ("jois-git/update-pr.md", "git diff --name-only <commit> HEAD"),
]
SLICE_FOLDERS = ("`slices/<slice>/`", "`slices/archived/<slice>/`")
SLICE_FILES = re.compile(r"`ARCHIVED\.md`, `source\.json` (and|or) `tasks\.md`")


def _sentence(name, phrase):
    lines = (COMMANDS / name).read_text(encoding="utf-8").splitlines()
    sentences = [s for line in lines for s in re.split(r"(?<=\.) (?=[A-Z])", line)]
    found = [s for s in sentences if phrase in s]
    assert len(found) == 1, f"{name}: {len(found)} sentences hold {phrase!r}"
    return found[0]


@pytest.mark.parametrize("name,phrase", RULE_SENTENCES)
def test_the_current_commit_rule_names_every_ignored_path(name, phrase):
    sentence = _sentence(name, phrase)

    assert "`wiki/`" in sentence
    assert "`CLAUDE.md`" in sentence
    assert SLICE_FILES.search(sentence)
    assert all(folder in sentence for folder in SLICE_FOLDERS)
    assert "moved between the two" in sentence
    assert "deletions of the slice's own working files and `designs/` copies" in sentence


@pytest.mark.parametrize("name", ["jois-code/apply.md", "jois-code/run.md", "jois-code/archive.md",
                                  "jois-git/write-pr.md", "jois-git/update-pr.md"])
def test_an_edited_working_file_still_makes_the_record_out_of_date(name):
    text = (COMMANDS / name).read_text(encoding="utf-8")

    assert "--diff-filter=D" in text
    assert "An edit to a `designs/` copy or to a working file other than `tasks.md`" in text
