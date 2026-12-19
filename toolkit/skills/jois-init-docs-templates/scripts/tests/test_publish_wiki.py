# jois-init:docs begin
import os
import stat
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import publish_wiki  # noqa: E402

TOKEN = "mocktoken-abc123"
ALICE = ["-c", "user.name=alice", "-c", "user.email=alice@example.com", "-c", "commit.gpgsign=false"]


@pytest.fixture(autouse=True)
def _offline_git(monkeypatch):
    """Git without prompts, a user config or a proxy, and no token unless a test sets one."""
    monkeypatch.setenv("GIT_TERMINAL_PROMPT", "0")
    monkeypatch.setenv("GCM_INTERACTIVE", "never")
    monkeypatch.setenv("GIT_CONFIG_GLOBAL", os.devnull)
    monkeypatch.setenv("GIT_CONFIG_NOSYSTEM", "1")
    for name in ("WIKI_PUSH_TOKEN", "http_proxy", "https_proxy", "HTTP_PROXY", "HTTPS_PROXY"):
        monkeypatch.delenv(name, raising=False)


def _git(cwd, *args):
    done = subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True, encoding="utf-8", check=True)
    return done.stdout


def _page(root, relative, text="# Title\n"):
    path = root / "wiki" / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


def _tree(root):
    """A minimal passing repo: pages two folders deep, and sorted hand-written navigation that links every page."""
    _page(root, "contributing/billing/refunds.md", "# Refunds\n\nSee [states](../orders/lifecycle.md#states).\n")
    _page(root, "contributing/orders/lifecycle.md", "# Order lifecycle\n")
    _page(root, "Home.md", "# Home\n\n## Contributing\n\n### Billing\n\n- [Refunds](contributing/billing/refunds.md)\n\n### Orders\n\n- [Lifecycle](contributing/orders/lifecycle.md)\n")
    _page(
        root, "_Sidebar.md",
        "- [Home](Home.md)\n\n**Contributing**\n- Billing\n  - [Refunds](contributing/billing/refunds.md)\n"
        "- Orders\n  - [Lifecycle](contributing/orders/lifecycle.md)\n",
    )
    return root / "wiki"


def _bare(tmp_path, name="app.wiki.git", branch="main"):
    bare = tmp_path / name
    _git(tmp_path, "init", "--bare", f"--initial-branch={branch}", str(bare))
    return bare


def _publish(root, bare, *extra):
    return publish_wiki.main(["--root", str(root), "--remote", str(bare), *extra])


def _files(bare, branch="main"):
    return _git(bare, "ls-tree", "-r", "--name-only", branch).split()


def _show(bare, path, branch="main"):
    return _git(bare, "show", f"{branch}:{path}")


def _commit_count(bare, branch="main"):
    return int(_git(bare, "rev-list", "--count", branch).strip())


def _web_edit(tmp_path, bare, path, text, branch="main"):
    """Someone edits the wiki in the browser: a commit by alice straight into the wiki."""
    work = tmp_path / "alice-clone"
    _git(tmp_path, "clone", str(bare), str(work))
    (work / path).write_text(text, encoding="utf-8")
    _git(work, "add", "-A")
    _git(work, *ALICE, "commit", "-m", "edit in the browser")
    _git(work, "push", "origin", f"HEAD:refs/heads/{branch}")


# --- page names and links -------------------------------------------------------------------------


def test_navigation_pages_are_written_in_lowercase(tmp_path):
    wiki = _tree(tmp_path)
    out = tmp_path / "out"
    publish_wiki.build_output(wiki, out)
    assert "home.md" in os.listdir(out) and "_sidebar.md" in os.listdir(out)
    assert "Home.md" not in os.listdir(out) and "_Sidebar.md" not in os.listdir(out)


def test_nested_page_keeps_its_folder(tmp_path):
    wiki = _tree(tmp_path)
    out = tmp_path / "out"
    written = publish_wiki.build_output(wiki, out)
    assert (out / "contributing" / "billing" / "refunds.md").is_file()
    assert "contributing/billing/refunds.md" in written
    assert not (out / "contributing-billing-refunds.md").exists()


def test_link_loses_md_and_keeps_its_anchor(tmp_path):
    wiki = _tree(tmp_path)
    out = tmp_path / "out"
    publish_wiki.build_output(wiki, out)
    text = (out / "contributing" / "billing" / "refunds.md").read_text(encoding="utf-8")
    assert "(../orders/lifecycle#states)" in text


def test_link_to_a_navigation_page_names_its_lowercase_file(tmp_path):
    wiki = _tree(tmp_path)
    _page(tmp_path, "contributing/billing/back.md", "[home](../../Home.md#top)\n")
    out = tmp_path / "out"
    publish_wiki.build_output(wiki, out)
    assert (out / "contributing/billing/back.md").read_text(encoding="utf-8") == "[home](../../home#top)\n"


def test_web_link_unknown_page_and_code_fence_stay_as_written(tmp_path):
    wiki = _tree(tmp_path)
    text = "[web](https://example.com/a.md) [gone](nope.md)\n```\n[c](Home.md)\n```\n"
    _page(tmp_path, "x.md", text)
    out = tmp_path / "out"
    publish_wiki.build_output(wiki, out)
    assert (out / "x.md").read_text(encoding="utf-8") == text


def test_navigation_links_start_with_a_slash(tmp_path):
    wiki = _tree(tmp_path)
    out = tmp_path / "out"
    publish_wiki.build_output(wiki, out)
    sidebar = (out / "_sidebar.md").read_text(encoding="utf-8")
    assert "(/contributing/orders/lifecycle)" in sidebar
    assert "(/home)" in sidebar
    assert "(/contributing/billing/refunds)" in (out / "home.md").read_text(encoding="utf-8")


def test_navigation_page_leaves_web_links_and_code_fences_alone(tmp_path):
    wiki = _tree(tmp_path)
    text = "- [Lifecycle](contributing/orders/lifecycle.md)\n- [web](https://example.com/a.md)\n```\n[c](Home.md)\n```\n"
    _page(tmp_path, "Home.md", text)
    out = tmp_path / "out"
    publish_wiki.build_output(wiki, out)
    assert (out / "home.md").read_text(encoding="utf-8") == text.replace(
        "(contributing/orders/lifecycle.md)", "(/contributing/orders/lifecycle)")


# --- addresses and the token ----------------------------------------------------------------------


@pytest.mark.parametrize("origin, expected", [
    ("https://gitlab.example.com/team/app.git", "https://gitlab.example.com/team/app.wiki.git"),
    ("git@gitlab.example.com:team/app.git", "git@gitlab.example.com:team/app.wiki.git"),
    ("ssh://git@gitlab.example.com/team/app.git", "ssh://git@gitlab.example.com/team/app.wiki.git"),
    ("https://gitlab.example.com/team/app", "https://gitlab.example.com/team/app.wiki.git"),
])
def test_wiki_address_replaces_dot_git(origin, expected):
    assert publish_wiki.wiki_address(origin) == expected


def test_token_goes_into_https_and_http_addresses():
    assert publish_wiki.with_token("https://gitlab.example.com/team/app.wiki.git", TOKEN) == (
        f"https://oauth2:{TOKEN}@gitlab.example.com/team/app.wiki.git")
    assert publish_wiki.with_token("http://127.0.0.1:1/app.wiki.git", TOKEN) == (
        f"http://oauth2:{TOKEN}@127.0.0.1:1/app.wiki.git")


def test_token_replaces_a_login_already_in_the_address():
    url = publish_wiki.with_token("https://jdoe:old@gitlab.example.com/team/app.wiki.git", TOKEN)
    assert url == f"https://oauth2:{TOKEN}@gitlab.example.com/team/app.wiki.git"


@pytest.mark.parametrize("url", [
    "git@gitlab.example.com:team/app.wiki.git",
    "ssh://git@gitlab.example.com/team/app.wiki.git",
    "/srv/git/app.wiki.git",
])
def test_token_is_not_added_to_other_addresses(url):
    assert publish_wiki.with_token(url, TOKEN) == url


def test_no_token_leaves_the_address_unchanged():
    url = "https://gitlab.example.com/team/app.wiki.git"
    assert publish_wiki.with_token(url, None) == url


def test_mask_hides_the_token_as_written_and_as_encoded():
    token = "a b/c"
    text = f"fatal: {token} and a%20b%2Fc"
    assert publish_wiki.mask(text, token) == "fatal: *** and ***"


def test_mask_hides_the_login_of_an_http_address():
    text = "git clone -- http://jdoe:secret@127.0.0.1:1/x.wiki.git failed: https://bob@example.com/y"
    masked = publish_wiki.mask(text, None)
    assert "secret" not in masked and "jdoe" not in masked and "bob" not in masked
    assert "http://***@127.0.0.1:1/x.wiki.git" in masked


def test_refused_access_says_which_permissions_the_token_needs(monkeypatch):
    refused = subprocess.CompletedProcess([], 128, "", "remote: HTTP Basic: Access denied")
    monkeypatch.setattr(publish_wiki.subprocess, "run", lambda *a, **k: refused)
    with pytest.raises(publish_wiki.PublishError) as err:
        publish_wiki.run_git(["push"], Path("."), TOKEN)
    assert "wiki create, read, update and delete permissions" in str(err.value)
    assert "write_repository" in str(err.value)
    assert "Developer" in str(err.value)


# --- publishing to a local bare repository --------------------------------------------------------


def test_first_publish_writes_the_pages_as_the_bot(tmp_path, capsys):
    root = tmp_path / "repo"
    _tree(root)
    bare = _bare(tmp_path)
    assert _publish(root, bare) == 0
    assert sorted(_files(bare)) == [
        "_sidebar.md", "contributing/billing/refunds.md", "contributing/orders/lifecycle.md", "home.md"]
    assert _git(bare, "log", "-1", "--format=%an", "main").strip() == "wiki-publish-bot"
    assert "(/home)" in _show(bare, "_sidebar.md")
    assert "branch 'main'" in capsys.readouterr().out


def test_capitalized_navigation_pages_already_in_the_wiki_are_renamed_to_lowercase(tmp_path):
    root = tmp_path / "repo"
    _tree(root)
    bare = _bare(tmp_path)
    seed = tmp_path / "seed"
    _git(tmp_path, "clone", str(bare), str(seed))
    (seed / "Home.md").write_text("# old home\n", encoding="utf-8")
    (seed / "_Sidebar.md").write_text("- old\n", encoding="utf-8")
    _git(seed, "add", "-A")
    _git(seed, *ALICE, "commit", "-m", "seed capitalized pages")
    _git(seed, "push", "origin", "HEAD:refs/heads/main")
    assert _publish(root, bare) == 0
    files = _files(bare)
    assert "home.md" in files and "_sidebar.md" in files
    assert "Home.md" not in files and "_Sidebar.md" not in files


def test_removed_page_is_deleted_from_the_wiki(tmp_path):
    root = tmp_path / "repo"
    _tree(root)
    bare = _bare(tmp_path)
    _publish(root, bare)
    for name in ("Home.md", "_Sidebar.md"):
        path = root / "wiki" / name
        text = "".join(line for line in path.read_text(encoding="utf-8").splitlines(True) if "lifecycle" not in line)
        path.write_text(text, encoding="utf-8")
    (root / "wiki/contributing/billing/refunds.md").write_text("# Refunds\n", encoding="utf-8")
    (root / "wiki/contributing/orders/lifecycle.md").unlink()
    assert _publish(root, bare) == 0
    assert "contributing/orders/lifecycle.md" not in _files(bare)
    assert "contributing/billing/refunds.md" in _files(bare)


def test_nothing_to_publish_pushes_no_commit(tmp_path, capsys):
    root = tmp_path / "repo"
    _tree(root)
    bare = _bare(tmp_path)
    _publish(root, bare)
    capsys.readouterr()
    assert _publish(root, bare) == 0
    assert "nothing to publish" in capsys.readouterr().out
    assert _commit_count(bare) == 1


def test_web_edit_is_warned_about_and_then_overwritten(tmp_path, capsys):
    root = tmp_path / "repo"
    _tree(root)
    bare = _bare(tmp_path)
    _publish(root, bare)
    _web_edit(tmp_path, bare, "home.md", "# edited in the browser\n")
    capsys.readouterr()
    assert _publish(root, bare) == 0
    out = capsys.readouterr().out
    assert "warning" in out and "alice" in out and "edit in the browser" in out
    assert "edited in the browser" not in _show(bare, "home.md")


def test_no_warning_for_the_bots_own_commits(tmp_path, capsys):
    root = tmp_path / "repo"
    _tree(root)
    bare = _bare(tmp_path)
    _publish(root, bare)
    _page(tmp_path / "repo", "contributing/orders/lifecycle.md", "# Order lifecycle\n\nChanged.\n")
    capsys.readouterr()
    assert _publish(root, bare) == 0
    assert "warning" not in capsys.readouterr().out
    assert _commit_count(bare) == 2


def test_wiki_address_is_taken_from_origin(tmp_path):
    root = tmp_path / "repo"
    _tree(root)
    _git(root, "init", "--initial-branch=main")
    _git(root, "remote", "add", "origin", (tmp_path / "app.git").as_posix())
    bare = _bare(tmp_path, "app.wiki.git")
    assert publish_wiki.main(["--root", str(root)]) == 0
    assert "home.md" in _files(bare)


def test_missing_origin_without_remote_fails_and_leaves_no_folder(tmp_path, capsys):
    root = tmp_path / "repo"
    _tree(root)
    _git(root, "init", "--initial-branch=main")
    assert publish_wiki.main(["--root", str(root)]) == 1
    assert "--remote" in capsys.readouterr().out


def test_out_writes_the_pages_without_cloning(tmp_path, capsys):
    root = tmp_path / "repo"
    _tree(root)
    out = tmp_path / "out"
    missing = tmp_path / "nowhere.wiki.git"
    assert _publish(root, missing, "--out", str(out)) == 0
    assert (out / "contributing/billing/refunds.md").is_file()
    assert not missing.exists()
    assert "wrote 4 page(s)" in capsys.readouterr().out


def test_checker_failure_blocks_the_publish(tmp_path, capsys):
    root = tmp_path / "repo"
    _tree(root)
    _page(root, "contributing/orders/lifecycle.md", "# Order lifecycle\n\n[gone](nope.md)\n")
    bare = _bare(tmp_path)
    assert _publish(root, bare) == 1
    out = capsys.readouterr().out
    assert "broken link 'nope.md'" in out and "nothing published" in out
    assert _git(bare, "for-each-ref").strip() == ""


def test_checker_failure_blocks_out_too(tmp_path):
    root = tmp_path / "repo"
    _tree(root)
    _page(root, "contributing/orders/lifecycle.md", "[gone](nope.md)\n")
    out = tmp_path / "out"
    assert _publish(root, tmp_path / "x.git", "--out", str(out)) == 1
    assert not out.exists()


def test_missing_wiki_folder_fails(tmp_path, capsys):
    root = tmp_path / "repo"
    root.mkdir()
    assert _publish(root, _bare(tmp_path)) == 1
    assert "folder not found" in capsys.readouterr().out


def test_unreachable_wiki_leaves_no_temporary_folder(tmp_path, monkeypatch, capsys):
    root = tmp_path / "repo"
    _tree(root)
    made = []

    def fake_mkdtemp(prefix=""):
        path = tmp_path / "work" / f"{prefix}{len(made)}"
        path.mkdir(parents=True)
        made.append(path)
        return str(path)

    monkeypatch.setattr(tempfile, "mkdtemp", fake_mkdtemp)
    assert _publish(root, tmp_path / "missing.wiki.git") == 1
    assert "failed" in capsys.readouterr().out
    assert len(made) == 1 and not made[0].exists()


def test_temporary_folder_is_removed_after_a_publish(tmp_path, monkeypatch):
    root = tmp_path / "repo"
    _tree(root)
    made = []
    real = tempfile.mkdtemp
    monkeypatch.setattr(tempfile, "mkdtemp", lambda prefix="": made.append(Path(real(prefix=prefix, dir=tmp_path))) or str(made[-1]))
    assert _publish(root, _bare(tmp_path)) == 0
    assert len(made) == 1 and not made[0].exists()


def test_remove_tree_removes_read_only_files(tmp_path):
    folder = tmp_path / "pack"
    folder.mkdir()
    locked = folder / "pack-1.idx"
    locked.write_text("x", encoding="utf-8")
    locked.chmod(stat.S_IREAD)
    publish_wiki.remove_tree(folder)
    assert not folder.exists()


# --- the token ------------------------------------------------------------------------------------


def test_token_does_not_stop_a_publish_to_a_local_path(tmp_path, monkeypatch):
    root = tmp_path / "repo"
    _tree(root)
    bare = _bare(tmp_path)
    monkeypatch.setenv("WIKI_PUSH_TOKEN", TOKEN)
    assert _publish(root, bare) == 0
    assert "home.md" in _files(bare)


def test_failed_push_shows_stars_in_place_of_the_token(tmp_path, monkeypatch, capsys):
    root = tmp_path / "repo"
    _tree(root)
    monkeypatch.setenv("WIKI_PUSH_TOKEN", TOKEN)
    assert _publish(root, "http://127.0.0.1:1/team/app.wiki.git") == 1
    out = capsys.readouterr()
    assert TOKEN not in out.out + out.err
    assert "***" in out.out


def test_login_in_the_address_is_hidden_when_git_fails_and_no_token_is_set(tmp_path, capsys):
    root = tmp_path / "repo"
    _tree(root)
    assert _publish(root, "http://user:secret@127.0.0.1:1/x.wiki.git") == 1
    out = capsys.readouterr()
    assert "secret" not in out.out + out.err
    assert "failed" in out.out


def test_token_is_not_in_the_clones_saved_remote(tmp_path, monkeypatch, capsys):
    root = tmp_path / "repo"
    _tree(root)
    bare = _bare(tmp_path)
    address = "http://gitlab.example.com/team/app.wiki.git"
    # Git rewrites the address with the token to the local bare repository, so the clone and the push stay offline.
    monkeypatch.setenv("GIT_CONFIG_COUNT", "1")
    monkeypatch.setenv("GIT_CONFIG_KEY_0", f"url.{bare.as_posix()}.insteadOf")
    monkeypatch.setenv("GIT_CONFIG_VALUE_0", f"http://oauth2:{TOKEN}@gitlab.example.com/team/app.wiki.git")
    monkeypatch.setenv("WIKI_PUSH_TOKEN", TOKEN)
    saved = []
    real_remove = publish_wiki.remove_tree

    def spy(path):
        clone = Path(path) / "clone"
        if clone.is_dir():
            saved.append(_git(clone, "config", "--get", "remote.origin.url").strip())
        real_remove(path)

    monkeypatch.setattr(publish_wiki, "remove_tree", spy)
    assert _publish(root, address) == 0
    assert "home.md" in _files(bare)
    assert saved == [address]
    assert TOKEN not in "".join(capsys.readouterr())


# --- the wiki branch ------------------------------------------------------------------------------


def test_branch_option_pushes_to_that_branch_and_prints_it(tmp_path, capsys):
    root = tmp_path / "repo"
    _tree(root)
    bare = _bare(tmp_path, branch="main")
    assert _publish(root, bare, "--branch", "master") == 0
    assert "home.md" in _files(bare, "master")
    assert "branch 'master'" in capsys.readouterr().out


def test_wiki_on_master_is_pushed_to_master(tmp_path, capsys):
    root = tmp_path / "repo"
    _tree(root)
    bare = _bare(tmp_path, branch="master")
    _publish(root, bare)
    _page(root, "contributing/orders/lifecycle.md", "# Order lifecycle\n\nChanged.\n")
    capsys.readouterr()
    assert _publish(root, bare) == 0
    assert _commit_count(bare, "master") == 2
    assert _git(bare, "for-each-ref", "--format=%(refname)").split() == ["refs/heads/master"]
    assert "branch 'master'" in capsys.readouterr().out
# jois-init:docs end
