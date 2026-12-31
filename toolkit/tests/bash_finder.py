"""Finds the bash that Claude Code uses, for the tests that run shell text."""

import shutil
import sys
from pathlib import Path


def find_bash() -> str | None:
    if sys.platform != "win32":
        return shutil.which("bash")
    # plain `bash` resolves to WSL on Windows, so take the one that ships with git
    git = shutil.which("git")
    if git is None:
        return None
    for parent in Path(git).resolve().parents[1:3]:
        candidate = parent / "bin" / "bash.exe"
        if candidate.is_file():
            return str(candidate)
    return None
