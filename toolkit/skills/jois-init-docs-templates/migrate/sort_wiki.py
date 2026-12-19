"""Sorts an existing wiki by audience, component and layer, from a move map the caller drafted.

Standard library only. Used once per project by `/jois-init:docs`. It lives in the template skill's
`migrate/` folder and is never copied into a project. The tree rules come from the template's
`scripts/check_docs.py`, loaded by path, so there is one definition of them.

  python sort_wiki.py --root . < map.json            dry run: print the moves and a unified diff, write nothing
  python sort_wiki.py --root . --apply < map.json    make exactly the changes the dry run printed

The map is JSON on standard input: {"moves": {"Workflow.md": "contributing/workflow.md"},
"routing_rows": ["| If you work on | ... |"]}. Move paths are relative to `wiki/`. `routing_rows`
is optional; each row is appended after the last line of the routing table of the root `CLAUDE.md`
(the first table whose lines link a page under `wiki/`).

The map is validated first. The script refuses (exit 1, writes nothing, names the page) when a page
is missing, a target is not a sorted place, a target is already a page, or two pages share a target.
After the move every page must pass the tree rules of `check_docs.py`, so a page the map leaves in an
unsorted place is refused too.

With `--apply` the script:
  - moves each page with `git mv` when git tracks it (a plain move otherwise);
  - rewrites every relative link to a moved page and every link of a moved page, in every page under
    `wiki/`, and every link and every inline-code path (`wiki/old.md`) that names a moved page in
    every other tracked markdown file, such as each `CLAUDE.md` and `README.md`. Anchors are kept.
    Outside a git repository, "other markdown" means the `*.md` files at the repo root and the
    `CLAUDE.md` files one folder down. A folder counts as the git repository only when it is the
    top level of one;
  - rebuilds `_Sidebar.md` from the new tree (each page keeps its old title and order) and `Home.md`
    (text before the first `##` heading stays, each link item keeps its line, prose follows the
    links of the folder that received most of its old section's pages, a section with no page
    links goes to the folder its heading names, else stays as its own section before
    `## About the docs`);
  - appends the routing rows.

An inline-code folder path in other markdown (`wiki/viewer/`) that names a folder no page will sit in
after the moves is never rewritten, because a folder can split across audiences. Both modes print
`warning: <file>:<line>: <path> ...` on standard error for each one.

The dry run and `--apply` share one planning function, so the diff printed is what is written.
Line endings of each file are kept.
"""

from __future__ import annotations

import argparse
import difflib
import importlib.util
import json
import os
import posixpath
import re
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parent.parent
CHECKER_PATH = SKILL_DIR / "scripts" / "check_docs.py"
ABOUT_HEADING = "About the docs"
ABOUT_LABEL = "about-the-docs"
SIDEBAR_TITLE_RE = re.compile(r"^#\s+\S")


def _load_checker():
    spec = importlib.util.spec_from_file_location("sort_wiki_check_docs", CHECKER_PATH)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


checker = _load_checker()
build_wiki = checker.build_wiki
WIKI = build_wiki.WIKI_DIR.as_posix()


class Refusal(Exception):
    """The map or the wiki cannot be migrated; carries one message per problem."""

    def __init__(self, problems: list[str]):
        super().__init__("; ".join(problems))
        self.problems = problems


@dataclass
class Doc:
    text: str  # always LF inside; `crlf` says how it is written
    crlf: bool = False

    def encoded(self) -> str:
        return self.text.replace("\n", "\r\n") if self.crlf else self.text


@dataclass
class Change:
    old: str | None  # repo-relative path before, None for a new file
    new: str
    old_doc: Doc | None
    new_doc: Doc


@dataclass
class Plan:
    moves: list[tuple[str, str]] = field(default_factory=list)  # repo-relative
    changes: list[Change] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


def _read(path: Path) -> Doc:
    raw = path.read_bytes().decode("utf-8")
    return Doc(raw.replace("\r\n", "\n"), "\r\n" in raw)


# ---------------------------------------------------------------- git

def _git(root: Path, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["git", "-C", str(root), *args], capture_output=True, check=False)


def is_repo_top(root: Path) -> bool:
    """True when `root` is the top level of a git repository (not just inside one)."""
    try:
        done = _git(root, "rev-parse", "--show-toplevel")
    except OSError:
        return False
    if done.returncode != 0:
        return False
    return os.path.samefile(done.stdout.decode("utf-8").strip(), root)


def tracked_files(root: Path, pathspec: str) -> set[str]:
    done = _git(root, "ls-files", "-z", "--", pathspec)
    return {name for name in done.stdout.decode("utf-8").split("\0") if name}


def other_markdown(root: Path, git: bool) -> list[str]:
    """Repo-relative markdown files outside `wiki/` whose links the migration may rewrite."""
    prefix = f"{WIKI}/"
    if git:
        found = {name for name in tracked_files(root, "*.md") if not name.startswith(prefix)}
    else:
        found = {p.name for p in root.glob("*.md") if p.is_file()}
        found |= {
            p.relative_to(root).as_posix()
            for p in root.glob("*/CLAUDE.md")
            if not p.parent.name.startswith(".") and p.parent.name != WIKI
        }
    if (root / "CLAUDE.md").is_file():
        found.add("CLAUDE.md")
    return sorted(found)


# ---------------------------------------------------------------- the map

def validate_moves(pages: list[str], raw: object) -> dict[str, str]:
    """The cleaned `{old: new}` map (paths relative to `wiki/`, identical pairs dropped), or a Refusal."""
    if not isinstance(raw, dict):
        raise Refusal(["'moves' must be an object of old path to new path"])
    problems: list[str] = []
    known, moves = set(pages), {}
    for old, new in raw.items():
        if not isinstance(new, str) or not new.endswith(".md") or new.startswith("/") or "\\" in new:
            problems.append(f"{WIKI}/{old}: target {new!r} must be a relative .md path with forward slashes")
            continue
        new = posixpath.normpath(new)
        if new.startswith(".."):
            problems.append(f"{WIKI}/{old}: target '{new}' leaves wiki/")
        elif old not in known:
            problems.append(f"{WIKI}/{old}: no such page (move paths are relative to {WIKI}/)")
        elif old in build_wiki.NAV_PAGES:
            problems.append(f"{WIKI}/{old}: {old} stays where it is, the migration rebuilds it")
        elif old != new:
            moves[old] = new
    by_target: dict[str, list[str]] = {}
    for old, new in moves.items():
        by_target.setdefault(new, []).append(old)
        if new in known:
            problems.append(f"{WIKI}/{old}: target '{WIKI}/{new}' is already a page")
    for new, olds in by_target.items():
        if len(olds) > 1:
            problems.append(f"{', '.join(f'{WIKI}/{o}' for o in sorted(olds))}: all move to '{WIKI}/{new}'")
    if problems:
        raise Refusal(problems)
    final = sorted({*known - moves.keys(), *moves.values()})
    problems = checker.check_tree(final)
    try:
        build_wiki.check_names(final)
    except build_wiki.WikiError as err:
        problems.append(f"{WIKI}: {err}")
    if problems:
        raise Refusal(problems)
    return moves


# ---------------------------------------------------------------- links

def _relative(target: str, start_dir: str) -> str:
    """The relative path from folder `start_dir` to `target`, both repo-relative without `..`."""
    parts, start = target.split("/"), start_dir.split("/") if start_dir else []
    common = 0
    while common < len(start) and common < len(parts) - 1 and start[common] == parts[common]:
        common += 1
    return "/".join([".."] * (len(start) - common) + parts[common:])


def rewrite_text(text: str, old_file: str, new_file: str, moves: dict[str, str]) -> str:
    """Point every relative link and inline-code path at the moved targets, from the file's new place.

    `moves` maps repo-relative old paths to new ones. Fenced code stays as written.
    """
    old_dir, new_dir = posixpath.dirname(old_file), posixpath.dirname(new_file)

    def link(match: re.Match[str]) -> str:
        target_text = match.group(2)
        if build_wiki.SCHEME_RE.match(target_text) or target_text.startswith(("#", "/")):
            return match.group(0)
        path, anchor = build_wiki.split_link(target_text)
        if not path:
            return match.group(0)
        target = posixpath.normpath(posixpath.join(old_dir, path))
        if target.startswith(".."):
            return match.group(0)
        new_target = moves.get(target, target)
        if new_target == target and old_dir == new_dir:
            return match.group(0)
        return f"{match.group(1)}{_relative(new_target, new_dir)}{anchor}{match.group(3)}"

    def inline(match: re.Match[str]) -> str:
        span = match.group(1)
        bare = span.removeprefix("./")
        if bare in moves:
            return f"`{span[: len(span) - len(bare)]}{moves[bare]}`"
        return match.group(0)

    out, in_fence = [], False
    for line in text.split("\n"):
        if line.lstrip().startswith("```"):
            in_fence = not in_fence
        elif not in_fence:
            line = checker.INLINE_CODE_RE.sub(inline, build_wiki.LINK_RE.sub(link, line))
        out.append(line)
    return "\n".join(out)


def stale_folder_warnings(path: str, text: str, final_pages: list[str]) -> list[str]:
    """A warning for each inline-code `wiki/<folder>/` path that names a folder no page will sit in.

    A folder can split across audiences and has no single new path, so the path is never rewritten.
    """
    prefix = f"{WIKI}/"
    warnings, in_fence = [], False
    for number, line in enumerate(text.split("\n"), start=1):
        if line.lstrip().startswith("```"):
            in_fence = not in_fence
            continue
        if in_fence:
            continue
        for match in checker.INLINE_CODE_RE.finditer(line):
            span = match.group(1)
            bare = span.removeprefix("./")
            if not bare.startswith(prefix) or not bare.endswith("/") or bare == prefix:
                continue
            folder = bare.removeprefix(prefix)
            if not any(page.startswith(folder) for page in final_pages):
                warnings.append(
                    f"{path}:{number}: {bare} names a folder that will not exist after the moves; fix it by hand"
                )
    return warnings


# ---------------------------------------------------------------- navigation files

def _live_flags(lines: list[str]) -> list[bool]:
    """For each line, whether it is outside fenced code and outside an HTML comment at its start."""
    flags, in_fence, in_comment = [], False, False
    for line in lines:
        fence = line.lstrip().startswith("```")
        flags.append(not in_fence and not in_comment and not fence)
        if fence:
            in_fence = not in_fence
        elif not in_fence:
            position = 0
            while True:
                marker = "-->" if in_comment else "<!--"
                found = line.find(marker, position)
                if found < 0:
                    break
                in_comment = not in_comment
                position = found + len(marker)
    return flags


def _tidy(lines: list[str]) -> list[str]:
    """Drop blank lines at both ends and collapse runs of blank lines to one."""
    out: list[str] = []
    for line in lines:
        if line.strip() or (out and out[-1].strip()):
            out.append(line)
    while out and not out[-1].strip():
        out.pop()
    return out


def _page_title(page: str, text: str | None) -> str:
    for line in (text or "").split("\n"):
        if line.startswith("# ") and line[2:].strip():
            return line[2:].strip()
    return posixpath.basename(page)[: -len(".md")].replace("-", " ").replace("_", " ")


def _sidebar_entries(text: str, known: set[str]) -> tuple[list[tuple[str, str]], bool, str | None]:
    """`(page, title)` in first-seen order, whether Home is linked, and the title line if any."""
    lines = text.split("\n")
    entries, seen, home_linked, title_line = [], set(), False, None
    for line, live in zip(lines, _live_flags(lines)):
        if not live:
            continue
        if title_line is None and not entries and SIDEBAR_TITLE_RE.match(line):
            title_line = line.rstrip()
            continue
        for match in build_wiki.LINK_RE.finditer(line):
            resolved = build_wiki.resolve_link(build_wiki.SIDEBAR, match.group(2))
            if resolved is None or resolved[0] not in known:
                continue
            page = resolved[0]
            if page == build_wiki.HOME:
                home_linked = True
            elif page not in seen:
                seen.add(page)
                entries.append((page, match.group(1)[1:-2]))
    return entries, home_linked, title_line


@dataclass
class _Layout:
    """The new tree: page order, the folders in emission order, and each page's title."""
    rank: dict[str, int]
    titles: dict[str, str]
    root_pages: list[str]
    folders: list[str]  # every folder that holds a page at any depth, depth-first, direct pages first
    direct: dict[str, list[str]]  # folder -> its direct pages in order


def _layout(page_list: list[str], entries: list[tuple[str, str]], texts: dict[str, str]) -> _Layout:
    pages = set(page_list)
    titles = {page: title for page, title in entries}
    order = [page for page, _ in entries] + sorted(p for p in pages if p not in titles and p not in build_wiki.NAV_PAGES)
    rank = {page: number for number, page in enumerate(order)}
    for page in order:
        titles.setdefault(page, _page_title(page, texts.get(page)))
    placed = [p for p in order if p in pages]
    root_pages = [p for p in placed if "/" not in p]
    folder_rank: dict[str, int] = {}
    direct: dict[str, list[str]] = {}
    for page in placed:
        parts = page.split("/")[:-1]
        for count in range(1, len(parts) + 1):
            folder_rank.setdefault("/".join(parts[:count]), rank[page])
        if parts:
            direct.setdefault("/".join(parts), []).append(page)
    folders: list[str] = []

    def walk(parent: str) -> None:
        names = sorted(
            (f for f in folder_rank if posixpath.dirname(f) == parent),
            key=lambda f: (folder_rank[f], f) if parent else (_audience_order(f), f),
        )
        for folder in names:
            folders.append(folder)
            walk(folder)

    walk("")
    return _Layout(rank, titles, root_pages, folders, direct)


def _audience_order(folder: str) -> int:
    return checker.AUDIENCES.index(folder) if folder in checker.AUDIENCES else len(checker.AUDIENCES)


def _folder_label(folder: str) -> str:
    return posixpath.basename(folder).replace("-", " ").capitalize()


def build_sidebar(layout: _Layout, home_linked: bool, title_line: str | None, comments: list[str]) -> str:
    out: list[str] = [title_line, ""] if title_line else []
    if home_linked:
        out.append(f"- [Home]({build_wiki.HOME})")
    out += [f"- [{layout.titles[p]}]({p})" for p in layout.root_pages]
    for folder in layout.folders:
        level = folder.count("/") + 1
        if level == 1:
            out += ["", f"**{_folder_label(folder)}**"]
            indent = ""
        else:
            indent = "  " * (level - 2)
            out.append(f"{indent}- {_folder_label(folder)}")
            indent += "  "
        out += [f"{indent}- [{layout.titles[p]}]({p})" for p in layout.direct.get(folder, [])]
    while out and not out[-1].strip():
        out.pop()
    for comment in comments:
        out += ["", comment]
    return "\n".join(out) + "\n"


@dataclass
class _Section:
    heading: str
    items: list[tuple[str, str]] = field(default_factory=list)  # (page, line)
    prose: list[str] = field(default_factory=list)


def _split_home(text: str, known: set[str], notes: list[str]) -> tuple[list[str], list[_Section]]:
    lines = text.split("\n")
    preamble: list[str] = []
    sections: list[_Section] = []
    seen: set[str] = set()
    for line, live in zip(lines, _live_flags(lines)):
        heading = checker.HEADING_RE.match(line) if live else None
        if heading:
            sections.append(_Section(heading.group(2)))
            continue
        if not sections:
            preamble.append(line)
            continue
        section = sections[-1]
        link = build_wiki.LINK_RE.search(line) if live and checker.LIST_ITEM_RE.match(line) else None
        resolved = build_wiki.resolve_link(build_wiki.HOME, link.group(2)) if link else None
        if resolved is None or resolved[0] not in known:
            section.prose.append(line)
        elif resolved[0] in seen:
            notes.append(f"dropped a second Home link item to '{resolved[0]}': {line.strip()}")
        else:
            seen.add(resolved[0])
            section.items.append((resolved[0], line))
    return preamble, sections


def build_home(text: str, layout: _Layout, pages: list[str], notes: list[str]) -> str:
    known = set(pages)
    preamble, sections = _split_home(text, known, notes)
    order = {folder: number for number, folder in enumerate(layout.folders)}
    item_lines = {page: line for section in sections for page, line in section.items}
    prose: dict[str, list[list[str]]] = {}
    standalone: list[tuple[str, list[str]]] = []
    for section in sections:
        block = _tidy(section.prose)
        if not block:
            continue
        folders = [posixpath.dirname(page) for page, _ in section.items if "/" in page]
        label = checker._label_folder(section.heading)
        if folders:
            target = max(set(folders), key=lambda f: (folders.count(f), -order[f]))
        elif section.items or label == ABOUT_LABEL:
            target = ""
        else:
            matches = [f for f in layout.folders if posixpath.basename(f) == label]
            target = matches[0] if matches else None
        if target is None:
            standalone.append((section.heading, block))
        else:
            prose.setdefault(target, []).append(block)

    def item(page: str) -> str:
        return item_lines.get(page) or f"- [{layout.titles[page]}]({page})"

    def joined(key: str) -> list[str]:
        blocks = prose.get(key, [])
        return [line for number, block in enumerate(blocks) for line in ([""] if number else []) + block]

    blocks: list[list[str]] = []
    for folder in layout.folders:
        body = [item(page) for page in layout.direct.get(folder, [])]
        text_lines = joined(folder)
        blocks.append([checker._heading_for(folder), ""] + body + ([""] if body and text_lines else []) + text_lines)
    for heading, block in standalone:
        blocks.append([f"## {heading}", ""] + block)
    about = [item(page) for page in layout.root_pages]
    about_text = joined("")
    if about or about_text:
        blocks.append([f"## {ABOUT_HEADING}", ""] + about + ([""] if about and about_text else []) + about_text)
    out = _tidy(preamble)
    for block in blocks:
        out += ["", *_tidy(block)]
    return "\n".join(out).lstrip("\n").rstrip("\n") + "\n"


# ---------------------------------------------------------------- routing rows

def append_routing_rows(text: str, rows: list[str]) -> str:
    """Append `rows` after the last line of the routing table: the first table that links a wiki page."""
    lines = text.split("\n")
    flags = [flag and line.lstrip().startswith("|") for line, flag in zip(lines, _live_flags(lines))]
    start = 0
    while start < len(lines):
        if not flags[start]:
            start += 1
            continue
        end = start
        while end + 1 < len(lines) and flags[end + 1]:
            end += 1
        if any(
            posixpath.normpath(build_wiki.split_link(m.group(2))[0]).startswith(f"{WIKI}/")
            for line in lines[start : end + 1]
            for m in build_wiki.LINK_RE.finditer(line)
            if not build_wiki.SCHEME_RE.match(m.group(2)) and not m.group(2).startswith(("#", "/"))
        ):
            return "\n".join(lines[: end + 1] + rows + lines[end + 1 :])
        start = end + 1
    raise Refusal(["CLAUDE.md: no routing table found (a table whose rows link a page under wiki/)"])


# ---------------------------------------------------------------- the plan

def build_plan(root: Path, raw_moves: object, rows: list[str] | None = None) -> Plan:
    """Everything the migration would do, computed without writing. Raises `Refusal`."""
    wiki = root / build_wiki.WIKI_DIR
    if not wiki.is_dir():
        raise Refusal([f"{WIKI}: folder not found under {root}"])
    pages = build_wiki.list_pages(wiki)
    moves = validate_moves(pages, raw_moves)
    rows = rows or []
    if any(not isinstance(row, str) or not row.strip().startswith("|") for row in rows):
        raise Refusal(["routing_rows: each row must be a markdown table line starting with '|'"])
    git = is_repo_top(root)
    full = {f"{WIKI}/{old}": f"{WIKI}/{new}" for old, new in moves.items()}
    old_paths = [f"{WIKI}/{p}" for p in pages] + other_markdown(root, git)
    old_docs = {path: _read(root / path) for path in old_paths}
    new_docs: dict[str, Doc] = {}
    for path, doc in old_docs.items():
        new_path = full.get(path, path)
        new_docs[new_path] = Doc(rewrite_text(doc.text, path, new_path, full), doc.crlf)

    plan = Plan(moves=sorted(full.items()))
    final_pages = sorted({*pages} - moves.keys() | set(moves.values()))
    texts = {p: new_docs[f"{WIKI}/{p}"].text for p in final_pages}
    sidebar_path, home_path = f"{WIKI}/{build_wiki.SIDEBAR}", f"{WIKI}/{build_wiki.HOME}"
    old_sidebar, old_home = old_docs.get(sidebar_path), old_docs.get(home_path)
    sidebar_text = new_docs[sidebar_path].text if old_sidebar else ""
    entries, home_linked, title_line = _sidebar_entries(sidebar_text, set(final_pages))
    layout = _layout(final_pages, entries, texts)
    comments = [m.group(0) for m in checker.COMMENT_RE.finditer(sidebar_text)]
    new_sidebar = build_sidebar(layout, home_linked, title_line, comments)
    new_home = build_home(new_docs[home_path].text if old_home else "", layout, final_pages, plan.notes)
    problems, outline = checker.analyze_sidebar(new_sidebar, final_pages)
    problems += checker.analyze_home(new_home, final_pages, outline)
    if problems:
        raise Refusal([f"rebuilt navigation fails the sorting check: {p}" for p in problems])
    new_docs[sidebar_path] = Doc(new_sidebar, old_sidebar.crlf if old_sidebar else False)
    new_docs[home_path] = Doc(new_home, old_home.crlf if old_home else False)

    if rows:
        claude = new_docs.get("CLAUDE.md")
        if claude is None:
            raise Refusal(["routing_rows: the repo has no root CLAUDE.md"])
        new_docs["CLAUDE.md"] = Doc(append_routing_rows(claude.text, [row.strip() for row in rows]), claude.crlf)

    for path in other_markdown(root, git):
        plan.warnings += stale_folder_warnings(path, new_docs[path].text, final_pages)

    reverse = {new: old for old, new in full.items()}
    for new_path in sorted(new_docs):
        old_path = reverse.get(new_path, new_path)
        old_doc = old_docs.get(old_path)
        if old_doc is None or old_path != new_path or old_doc.text != new_docs[new_path].text:
            plan.changes.append(Change(old_path if old_doc else None, new_path, old_doc, new_docs[new_path]))
    return plan


# ---------------------------------------------------------------- output and writing

def render_diff(plan: Plan) -> str:
    """The moves, then a git-style unified diff of every change, so `git apply` takes it."""
    out = [f"move {old} -> {new}\n" for old, new in plan.moves]
    for change in plan.changes:
        old_text = change.old_doc.encoded() if change.old_doc else ""
        new_text = change.new_doc.encoded()
        old_name = change.old or change.new
        out.append(f"diff --git a/{old_name} b/{change.new}\n")
        if change.old_doc is None:
            out.append("new file mode 100644\n")
        elif change.old != change.new:
            if old_text == new_text:
                out.append("similarity index 100%\n")
            out += [f"rename from {change.old}\n", f"rename to {change.new}\n"]
        if old_text == new_text:
            continue
        old_lines, new_lines = old_text.splitlines(keepends=True), new_text.splitlines(keepends=True)
        for line in difflib.unified_diff(
            old_lines, new_lines,
            fromfile=f"a/{old_name}" if change.old_doc else "/dev/null", tofile=f"b/{change.new}", lineterm="\n",
        ):
            out.append(line if line.endswith("\n") else f"{line}\n\\ No newline at end of file\n")
    return "".join(out)


def apply_plan(root: Path, plan: Plan) -> None:
    """Move the pages, then write each changed file. Nothing else writes."""
    tracked = tracked_files(root, WIKI) if is_repo_top(root) else set()
    for old, new in plan.moves:
        (root / new).parent.mkdir(parents=True, exist_ok=True)
        if old in tracked:
            done = _git(root, "mv", "--", old, new)
            if done.returncode != 0:
                raise OSError(f"git mv {old} {new} failed: {done.stderr.decode('utf-8', errors='replace').strip()}")
        else:
            (root / old).replace(root / new)
        folder = (root / old).parent
        while folder != root / WIKI and folder.is_dir() and not any(folder.iterdir()):
            folder.rmdir()
            folder = folder.parent
    for change in plan.changes:
        if change.old_doc is not None and change.old_doc.encoded() == change.new_doc.encoded():
            continue
        with open(root / change.new, "w", encoding="utf-8", newline="") as handle:
            handle.write(change.new_doc.encoded())


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Sort a wiki by audience, component and layer from a move map on standard input.",
        epilog=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument("--root", type=Path, default=Path.cwd(), help="the repo root (default: the current folder)")
    parser.add_argument("--apply", action="store_true", help="write the changes (default: print them only)")
    args = parser.parse_args(argv)
    sys.stdout.reconfigure(encoding="utf-8", newline="")
    sys.stderr.reconfigure(encoding="utf-8")
    try:
        data = json.loads(sys.stdin.buffer.read().decode("utf-8"))
        if not isinstance(data, dict) or "moves" not in data:
            raise ValueError("expected an object with a 'moves' key")
        rows = data.get("routing_rows") or []
        if not isinstance(rows, list):
            raise ValueError("'routing_rows' must be a list of table rows")
    except (ValueError, UnicodeDecodeError) as err:
        print(f"bad input: {err}", file=sys.stderr)
        return 2
    root = args.root.resolve()
    try:
        plan = build_plan(root, data["moves"], rows)
    except Refusal as err:
        for problem in err.problems:
            print(f"refused: {problem}", file=sys.stderr)
        return 1
    sys.stdout.write(render_diff(plan))
    for note in plan.notes:
        print(f"note: {note}", file=sys.stderr)
    for warning in plan.warnings:
        print(f"warning: {warning}", file=sys.stderr)
    if args.apply:
        apply_plan(root, plan)
        print(f"applied: {len(plan.moves)} move(s), {len(plan.changes)} file(s) changed", file=sys.stderr)
    else:
        print("dry run: nothing written (add --apply to write exactly this diff)", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
