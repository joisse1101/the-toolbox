# jois-init:docs begin
"""Publishes the pages under `wiki/` to a GitLab project's wiki, one way, from your machine.

Standard library only (and `git`). The repo root is the parent of this script's folder (override with `--root`).

  python scripts/publish_wiki.py                 check the docs, then publish
  python scripts/publish_wiki.py --out DIR       check the docs and write the wiki pages to DIR, no clone, no push
  python scripts/publish_wiki.py --remote URL    publish to this wiki address instead of the one taken from `origin`
  python scripts/publish_wiki.py --branch NAME   push to this wiki branch instead of the clone's own

The wiki address is the `origin` address with `.git` replaced by `.wiki.git`. The script runs
`check_docs.py` first and refuses to publish when it reports a problem. It builds and clones in a
temporary folder and removes it at the end. The wiki keeps the folder tree of `wiki/`: `Home.md`
becomes `home.md`, `_Sidebar.md` becomes `_sidebar.md`, links lose their `.md` (anchors stay) and
the links of the two navigation pages start with `/`. Links in fenced code and web links stay as written.

The wiki is a mirror of `wiki/`: pages that are not in `wiki/` are deleted from it, and the script
commits as `wiki-publish-bot` only when something changed. Before it overwrites, it warns about wiki
commits that were not made by that bot since its last publish (edits made in the browser).

Set `WIKI_PUSH_TOKEN` to a token that can push to the wiki; it is used only in http(s) addresses and
is hidden as `***` in every message (so is a login written in an address). Without it git uses your saved login.
git never waits for a password prompt.
"""

from __future__ import annotations

import argparse
import os
import posixpath
import re
import shutil
import stat
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import quote

sys.path.insert(0, str(Path(__file__).resolve().parent))

import build_wiki  # noqa: E402
import check_docs  # noqa: E402

TOKEN_ENV = "WIKI_PUSH_TOKEN"
BOT_NAME = "wiki-publish-bot"
BOT_EMAIL = "wiki-publish-bot@example.com"
MASK = "***"
NAV_NAMES = {build_wiki.HOME: "home.md", build_wiki.SIDEBAR: "_sidebar.md"}
ACCESS_REFUSED_WORDS = ("403", "401", "authentication failed", "access denied", "could not read username", "http basic")
ACCESS_HINT = (
    "access to the wiki was refused: the token must be able to push to the wiki. Use a fine-grained token with "
    "the wiki create, read, update and delete permissions, or a token with the write_repository scope from an "
    "account with a role such as Developer. Without a token, sign in to git for this host first"
)
USERINFO_RE = re.compile(r"(https?://)[^/@\s]+@")


class PublishError(RuntimeError):
    """A problem that stops the publish; its message never holds the token."""


def wiki_address(origin: str) -> str:
    """The wiki address of a project address: `.git` becomes `.wiki.git`.

    `https://gitlab.example.com/team/app.git` -> `https://gitlab.example.com/team/app.wiki.git`.
    An address without `.git` gets `.wiki.git` appended.
    """
    origin = origin.strip().rstrip("/")
    return (origin[: -len(".git")] if origin.endswith(".git") else origin) + ".wiki.git"


def with_token(url: str, token: str | None) -> str:
    """Put the token into an http(s) address as `oauth2:<token>@`; other addresses stay unchanged."""
    if not token:
        return url
    match = re.match(r"^(https?://)(?:[^/@]*@)?(.*)$", url)
    if match is None:
        return url
    return f"{match.group(1)}oauth2:{quote(token, safe='')}@{match.group(2)}"


def mask(text: str, token: str | None) -> str:
    """Hide the token, as written and as URL-encoded, and the login of any http(s) address, in `text`."""
    text = USERINFO_RE.sub(rf"\1{MASK}@", text)
    if not token:
        return text
    return text.replace(token, MASK).replace(quote(token, safe=""), MASK)


def rewrite_links(text: str, page: str, pages: set[str]) -> str:
    """Strip `.md` from every link to a known page, keeping anchors.

    On a navigation page (`Home.md`, `_Sidebar.md`) the link also starts with `/`, because the
    wiki resolves those pages' links against the page itself, not the wiki root. A link to a
    navigation page names its lowercase file. Links in fenced code and links to unknown pages stay as written.
    """
    root_style = page in build_wiki.NAV_PAGES
    lines, in_fence = [], False
    for line in text.split("\n"):
        if line.lstrip().startswith("```"):
            in_fence = not in_fence
        elif not in_fence:
            line = build_wiki.LINK_RE.sub(lambda m: _rewrite(m, page, pages, root_style), line)
        lines.append(line)
    return "\n".join(lines)


def _rewrite(match: re.Match[str], page: str, pages: set[str], root_style: bool) -> str:
    resolved = build_wiki.resolve_link(page, match.group(2))
    if resolved is None or resolved[0] not in pages:
        return match.group(0)
    target, anchor = resolved
    if root_style:
        path = "/" + _published_name(target)[: -len(".md")]
    else:
        path = build_wiki.split_link(match.group(2))[0][: -len(".md")]
        if target in NAV_NAMES:
            path = posixpath.join(posixpath.dirname(path), NAV_NAMES[target][: -len(".md")])
    return f"{match.group(1)}{path}{anchor}{match.group(3)}"


def _published_name(page: str) -> str:
    return NAV_NAMES.get(page, page)


def build_output(wiki: Path, out: Path) -> list[str]:
    """Write the pages to `out`, keeping the folder tree; returns the paths written."""
    pages = build_wiki.list_pages(wiki)
    known = set(pages)
    out.mkdir(parents=True, exist_ok=True)
    written = []
    for page in pages:
        text = (wiki / page).read_text(encoding="utf-8")
        name = _published_name(page)
        target = out / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(rewrite_links(text, page, known), encoding="utf-8", newline="\n")
        written.append(name)
    return written


def _make_writable(func, path, _error) -> None:
    """rmtree handler: git leaves read-only pack files on Windows, so clear the bit and retry."""
    os.chmod(path, stat.S_IWRITE)
    func(path)


def remove_tree(path: Path) -> None:
    """Remove a folder even when it holds read-only files."""
    if sys.version_info >= (3, 12):
        shutil.rmtree(path, onexc=_make_writable)
    else:
        shutil.rmtree(path, onerror=_make_writable)


def run_git(args: list[str], cwd: Path, token: str | None = None) -> str:
    """Run git without prompts; returns stdout. A failure raises PublishError with the token hidden."""
    env = {**os.environ, "GIT_TERMINAL_PROMPT": "0", "GCM_INTERACTIVE": "never"}
    # core.ignorecase=false: on Windows and macOS an existing `Home.md` must be renamed to `home.md`, not kept.
    command = ["git", "-c", "core.autocrlf=false", "-c", "core.ignorecase=false", *args]
    try:
        done = subprocess.run(command, cwd=cwd, env=env, capture_output=True, text=True, encoding="utf-8",
                              errors="replace", check=False)
    except OSError as err:
        raise PublishError(f"cannot run git: {err}") from err
    if done.returncode != 0:
        detail = mask((done.stderr or done.stdout).strip(), token)
        message = f"git {mask(' '.join(args), token)} failed: {detail}"
        if any(word in detail.lower() for word in ACCESS_REFUSED_WORDS):
            message += f"\n{ACCESS_HINT}"
        raise PublishError(message)
    return done.stdout


def origin_wiki_address(root: Path) -> str:
    """The wiki address taken from the repo's `origin`."""
    try:
        origin = run_git(["remote", "get-url", "origin"], root).strip()
    except PublishError as err:
        raise PublishError(f"no 'origin' remote to take the wiki address from; pass --remote ({err})") from err
    return wiki_address(origin)


def warn_about_web_edits(clone: Path) -> None:
    """Print the wiki commits not made by the bot since its last publish; the publish goes on."""
    try:
        run_git(["rev-parse", "--verify", "HEAD"], clone)
    except PublishError:
        return  # an empty wiki has no commits
    log = run_git(["log", "--format=%h%x09%an%x09%s"], clone).splitlines()
    foreign = []
    for entry in log:
        short, author, subject = (entry.split("\t", 2) + ["", ""])[:3]
        if author == BOT_NAME:
            break
        foreign.append(f"  {short} {author}: {subject}")
    if foreign:
        print(f"warning: the wiki has {len(foreign)} commit(s) not made by {BOT_NAME} since the last publish; "
              "this publish overwrites them:")
        print("\n".join(foreign))


def mirror(build: Path, clone: Path) -> None:
    """Make the clone's files equal to the build's: everything but `.git` is replaced."""
    for child in clone.iterdir():
        if child.name == ".git":
            continue
        if child.is_dir():
            remove_tree(child)
        else:
            child.unlink()
    shutil.copytree(build, clone, dirs_exist_ok=True)


def publish(wiki: Path, remote: str, token: str | None, branch: str | None, workdir: Path) -> int:
    """Build the pages, mirror them into a clone of the wiki and push when something changed."""
    authed = with_token(remote, token)
    build, clone = workdir / "build", workdir / "clone"
    written = build_output(wiki, build)
    run_git(["clone", "--", authed, str(clone)], workdir, token)
    run_git(["remote", "set-url", "origin", remote], clone, token)  # the clone keeps no token
    branch = branch or run_git(["symbolic-ref", "--short", "HEAD"], clone, token).strip()
    warn_about_web_edits(clone)
    mirror(build, clone)
    # Empty the index first: on a case-insensitive disk git finds `home.md` where the index holds `Home.md`
    # and would keep both names, so the index is rebuilt from the files on disk.
    run_git(["rm", "-r", "-q", "--cached", "--ignore-unmatch", "."], clone, token)
    run_git(["add", "-A"], clone, token)
    if not run_git(["status", "--porcelain"], clone, token).strip():
        print(f"wiki already matches wiki/ on branch '{branch}'; nothing to publish")
        return 0
    identity = ["-c", f"user.name={BOT_NAME}", "-c", f"user.email={BOT_EMAIL}", "-c", "commit.gpgsign=false"]
    run_git([*identity, "commit", "-m", "Publish wiki from wiki/"], clone, token)
    run_git(["push", authed, f"HEAD:refs/heads/{branch}"], clone, token)
    print(f"published {len(written)} page(s) to branch '{branch}' of the wiki")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Publish wiki/ to the project's GitLab wiki.")
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent,
                        help="the repo root (default: the parent of this script's folder)")
    parser.add_argument("--remote", help="the wiki address (default: the `origin` address with .git -> .wiki.git)")
    parser.add_argument("--out", type=Path, help="write the wiki pages to this folder and stop: no clone, no push")
    parser.add_argument("--branch", help="the wiki branch to push to (default: the clone's own branch)")
    args = parser.parse_args(argv)
    root = args.root.resolve()
    problems = check_docs.check_docs(root)
    if problems:
        print("\n".join(problems))
        print(f"\ndocs check failed: {len(problems)} problem(s); nothing published")
        return 1
    wiki = root / build_wiki.WIKI_DIR
    if args.out:
        written = build_output(wiki, args.out)
        print(f"wrote {len(written)} page(s) to {args.out}")
        return 0
    token = os.environ.get(TOKEN_ENV, "").strip() or None
    workdir = None
    try:
        remote = args.remote or origin_wiki_address(root)
        workdir = Path(tempfile.mkdtemp(prefix="wiki-publish-"))
        return publish(wiki, remote, token, args.branch, workdir)
    except PublishError as err:
        print(mask(str(err), token))
        return 1
    finally:
        if workdir is not None:
            remove_tree(workdir)


if __name__ == "__main__":
    sys.exit(main())
# jois-init:docs end
